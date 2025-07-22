import { NextRequest, NextResponse } from 'next/server'
import { getKeycloakAdminClient } from '@/lib/keycloak-admin'

export async function GET(
  request: NextRequest, 
  { params }: { params: Promise<{ realmName: string }> }
) {
  const { realmName } = await params
  
  try {
    console.log(`🔍 Debugging realm: ${realmName}`)
    
    const adminClient = await getKeycloakAdminClient()
    
    // Get detailed realm information
    console.log(`📊 Fetching realm details...`)
    const realm = await adminClient.realms.findOne({ realm: realmName })
    
    if (!realm) {
      return NextResponse.json({
        error: `Realm ${realmName} not found`,
        realmName
      }, { status: 404 })
    }
    
    // Get clients in the realm
    console.log(`👥 Fetching clients...`)
    adminClient.setConfig({ realmName })
    const clients = await adminClient.clients.find()
    
    // Get realm roles
    console.log(`🔐 Fetching roles...`)
    const roles = await adminClient.roles.find()
    
    // Get users count
    console.log(`👤 Fetching users...`)
    const users = await adminClient.users.find()
    
    // Try to manually check the OpenID configuration URL
    const keycloakUrl = process.env.KEYCLOAK_URL || 'http://localhost:8080'
    const wellKnownUrl = `${keycloakUrl}/realms/${realmName}/.well-known/openid_connect_configuration`
    
    let openIdConfig = null
    let openIdError = null
    
    try {
      console.log(`🌐 Testing OpenID Connect endpoint: ${wellKnownUrl}`)
      const response = await fetch(wellKnownUrl)
      if (response.ok) {
        openIdConfig = await response.json()
      } else {
        openIdError = `HTTP ${response.status}: ${response.statusText}`
      }
    } catch (error) {
      openIdError = error instanceof Error ? error.message : 'Unknown error'
    }
    
    return NextResponse.json({
      success: true,
      realmName,
      realm: {
        id: realm.id,
        realm: realm.realm,
        displayName: realm.displayName,
        enabled: realm.enabled,
        registrationAllowed: realm.registrationAllowed,
        loginWithEmailAllowed: realm.loginWithEmailAllowed,
        // Add more relevant fields
        adminEvents: realm.adminEventsEnabled,
        events: realm.eventsEnabled,
        internationalization: realm.internationalizationEnabled,
        sslRequired: realm.sslRequired,
      },
      clients: clients.map(client => ({
        id: client.id,
        clientId: client.clientId,
        enabled: client.enabled,
        publicClient: client.publicClient,
        standardFlowEnabled: client.standardFlowEnabled,
        directAccessGrantsEnabled: client.directAccessGrantsEnabled,
        serviceAccountsEnabled: client.serviceAccountsEnabled,
        protocol: client.protocol,
        redirectUris: client.redirectUris,
        webOrigins: client.webOrigins,
      })),
      roles: roles.map(role => ({
        name: role.name,
        description: role.description,
      })),
      usersCount: users.length,
      openIdConnect: {
        url: wellKnownUrl,
        working: !!openIdConfig,
        error: openIdError,
        config: openIdConfig ? {
          issuer: openIdConfig.issuer,
          authorization_endpoint: openIdConfig.authorization_endpoint,
          token_endpoint: openIdConfig.token_endpoint,
          userinfo_endpoint: openIdConfig.userinfo_endpoint,
        } : null
      }
    })
    
  } catch (error) {
    console.error(`❌ Realm debug error:`, error)
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      realmName: realmName
    }, { status: 500 })
  }
} 