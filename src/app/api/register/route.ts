import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { 
  createRealm, 
  createUserInRealm, 
  checkRealmExists, 
  checkUserExists
} from '@/lib/keycloak-admin'

const registerSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  companyName: z.string().min(1, 'Company name is required'),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validatedData = registerSchema.parse(body)
    
    const { firstName, lastName, email, password, companyName } = validatedData
    
    // Convert company name to a valid realm name (lowercase, no spaces, etc.)
    const realmName = companyName.toLowerCase().replace(/[^a-z0-9]/g, '-')
    
    console.log(`🚀 Registration started for company: ${companyName} (realm: ${realmName})`)
    
    // Check if realm already exists
    console.log(`🔍 Checking if realm ${realmName} exists...`)
    const realmExists = await checkRealmExists(realmName)
    
    if (!realmExists) {
      // Create new realm for the company
      console.log(`🏗️ Realm ${realmName} doesn't exist, creating it...`)
      try {
        await createRealm({
          realmName: realmName,
          displayName: companyName,
          enabled: true,
        })
        
        console.log(`✅ Successfully created realm: ${realmName}`)
        
        // Double-check that realm was created
        const verifyRealm = await checkRealmExists(realmName)
        if (!verifyRealm) {
          throw new Error(`Realm ${realmName} was not created successfully`)
        }
        console.log(`✅ Verified realm ${realmName} exists after creation`)
        
      } catch (error) {
        console.error('❌ Error creating realm:', error)
        return NextResponse.json(
          { 
            error: 'Failed to create company realm',
            details: error instanceof Error ? error.message : 'Unknown error'
          },
          { status: 500 }
        )
      }
    } else {
      console.log(`✅ Realm ${realmName} already exists`)
    }
    
    // Check if user already exists in the realm
    console.log(`🔍 Checking if user ${email} exists in realm ${realmName}...`)
    const userExists = await checkUserExists(realmName, email)
    
    if (userExists) {
      console.log(`❌ User ${email} already exists in realm ${realmName}`)
      return NextResponse.json(
        { error: 'User already exists in this company' },
        { status: 409 }
      )
    }
    
    console.log(`✅ User ${email} doesn't exist in realm ${realmName}, proceeding with creation`)
    
    // Create user in the realm
    try {
      console.log(`👤 Creating user ${email} in realm ${realmName}...`)
      const user = await createUserInRealm(realmName, {
        firstName,
        lastName,
        email,
        username: email, // Use email as username
        password,
        enabled: true,
      })
      
      console.log(`🎉 User registration completed successfully!`)
      console.log(`   - Realm: ${realmName}`)
      console.log(`   - User: ${email}`)
      console.log(`   - User ID: ${user.id}`)
      
      return NextResponse.json({
        message: 'User registered successfully',
        realmName: realmName,
        companyName: companyName,
        userId: user.id,
      }, { status: 201 })
      
    } catch (error) {
      console.error('❌ Error creating user:', error)
      
      // Provide more specific error messages
      let errorMessage = 'Failed to create user'
      if (error instanceof Error) {
        if (error.message.includes('Realm') && error.message.includes('not found')) {
          errorMessage = `Realm ${realmName} was not found. Please try again.`
        } else if (error.message.includes('User exists')) {
          errorMessage = 'User already exists in this company'
        } else {
          errorMessage = error.message
        }
      }
      
      return NextResponse.json(
        { 
          error: errorMessage,
          details: error instanceof Error ? error.message : 'Unknown error',
          realmName: realmName
        },
        { status: 500 }
      )
    }
    
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error('❌ Validation error:', error.issues)
      return NextResponse.json(
        { error: 'Validation failed', details: error.issues },
        { status: 400 }
      )
    }
    
    console.error('❌ Registration error:', error)
    return NextResponse.json(
      { 
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
