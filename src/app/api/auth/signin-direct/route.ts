import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getKeycloakAdminClient } from '@/lib/keycloak-admin'
import { SignJWT } from 'jose'

const signinSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
  companyName: z.string().min(1, 'Company name is required'),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, password, companyName } = signinSchema.parse(body)
    
    console.log(`🔐 Direct authentication attempt for ${email} in company: ${companyName}`)
    
    // Convert company name to realm name
    const realmName = companyName.toLowerCase().replace(/[^a-z0-9]/g, '-')
    console.log(`🔄 Converted company "${companyName}" to realm "${realmName}"`)
    
    // Step 1: Verify realm exists
    const adminClient = await getKeycloakAdminClient()
    
    try {
      await adminClient.realms.findOne({ realm: realmName })
      console.log(`✅ Realm ${realmName} exists`)
    } catch {
      console.log(`❌ Realm ${realmName} not found`)
      return NextResponse.json(
        { error: `Company "${companyName}" not found. Please check the company name.` },
        { status: 404 }
      )
    }
    
    // Step 2: Authenticate user in the specific realm
    console.log(`🔑 Authenticating user ${email} in realm ${realmName}`)
    
    try {
      // Create a temporary client for user authentication
      const userAuthClient = await import('@keycloak/keycloak-admin-client').then(m => new m.default({
        baseUrl: process.env.KEYCLOAK_URL || 'http://localhost:8080',
        realmName: realmName,
      }))
      
      // Try to authenticate the user
      await userAuthClient.auth({
        username: email,
        password: password,
        grantType: 'password',
        clientId: 'nextjs-app', // Use the client we created for this realm
      })
      
      console.log(`✅ User ${email} authenticated successfully in realm ${realmName}`)
      
    } catch (authError) {
      console.error(`❌ Authentication failed for ${email}:`, authError)
      
      // Check if it's invalid credentials vs other error
      if (authError && typeof authError === 'object' && 'response' in authError) {
        const errorWithResponse = authError as { response?: { status?: number } }
        if (errorWithResponse.response?.status === 401) {
          return NextResponse.json(
            { error: 'Invalid email or password' },
            { status: 401 }
          )
        }
      }
      
      return NextResponse.json(
        { error: 'Authentication failed. Please try again.' },
        { status: 500 }
      )
    }
    
    // Step 3: Get user details from Keycloak
    console.log(`👤 Fetching user details for ${email}`)
    
    adminClient.setConfig({ realmName })
    const users = await adminClient.users.find({ email: email, exact: true })
    
    if (users.length === 0) {
      console.log(`❌ User ${email} not found in realm ${realmName}`)
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }
    
    const user = users[0]
    console.log(`✅ User details retrieved: ${user.id}`)
    
    // Step 4: Create JWT session token
    const secret = new TextEncoder().encode(
      process.env.NEXTAUTH_SECRET || 'fallback-secret-for-development'
    )
    
    const sessionData = {
      userId: user.id,
      email: user.email,
      name: user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : user.username,
      realm: realmName,
      companyName: companyName,
    }
    
    const token = await new SignJWT(sessionData)
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('24h')
      .sign(secret)
    
    // Step 5: Create response with session cookie
    const response = NextResponse.json({
      success: true,
      message: 'Authentication successful',
      user: {
        id: user.id,
        email: user.email,
        name: sessionData.name,
        realm: realmName,
        companyName: companyName,
      }
    })
    
    // Set session cookie
    response.cookies.set('auth-session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24, // 24 hours
      path: '/',
    })
    
    console.log(`🎉 Authentication successful! Session created for ${email}`)
    
    return response
    
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error('❌ Validation error:', error.issues)
      return NextResponse.json(
        { error: 'Invalid request data', details: error.issues },
        { status: 400 }
      )
    }
    
    console.error('❌ Direct authentication error:', error)
    return NextResponse.json(
      { 
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
} 