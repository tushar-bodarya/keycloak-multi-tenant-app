import { NextResponse } from 'next/server'
import { getKeycloakAdminClient } from '@/lib/keycloak-admin'

export async function GET() {
  try {
    console.log('🔍 Keycloak health check started...')
    
    // Test admin client connection
    const adminClient = await getKeycloakAdminClient()
    console.log('✅ Admin client created successfully')
    
    // Test by trying to access master realm
    const masterRealm = await adminClient.realms.findOne({ realm: 'master' })
    console.log('✅ Master realm accessed successfully')
    
    // List all realms to see what's available
    const realms = await adminClient.realms.find()
    console.log(`📊 Found ${realms.length} realms:`, realms.map(r => ({ 
      realm: r.realm, 
      displayName: r.displayName, 
      enabled: r.enabled 
    })))
    
    return NextResponse.json({
      success: true,
      message: 'Keycloak connection is healthy',
      keycloakUrl: process.env.KEYCLOAK_URL,
      masterRealm: {
        id: masterRealm?.id,
        realm: masterRealm?.realm,
        enabled: masterRealm?.enabled
      },
      availableRealms: realms.map(r => ({
        realm: r.realm,
        displayName: r.displayName,
        enabled: r.enabled
      }))
    })
    
  } catch (error) {
    console.error('❌ Keycloak health check failed:', error)
    
    let errorDetails = 'Unknown error'
    if (error instanceof Error) {
      errorDetails = error.message
    }
    
    return NextResponse.json({
      success: false,
      error: 'Keycloak connection failed',
      details: errorDetails,
      keycloakUrl: process.env.KEYCLOAK_URL,
      adminUsername: process.env.KEYCLOAK_ADMIN_USERNAME,
      // Don't log password for security
    }, { status: 500 })
  }
} 