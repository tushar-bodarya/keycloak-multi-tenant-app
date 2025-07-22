import KcAdminClient from '@keycloak/keycloak-admin-client'

let kcAdminClient: KcAdminClient | null = null

export const getKeycloakAdminClient = async (): Promise<KcAdminClient> => {
  // For debugging, let's not use the cached client to avoid state issues
  // Comment out the caching for now
  // if (!kcAdminClient) {
    console.log(`🏗️ Creating new Keycloak admin client...`)
    console.log(`🌐 Keycloak URL: ${process.env.KEYCLOAK_URL}`)
    console.log(`👤 Admin Username: ${process.env.KEYCLOAK_ADMIN_USERNAME}`)
    console.log(`🔑 Admin Password: ${process.env.KEYCLOAK_ADMIN_PASSWORD ? '[SET]' : '[NOT SET]'}`)
    
    kcAdminClient = new KcAdminClient({
      baseUrl: process.env.KEYCLOAK_URL || 'http://localhost:8080',
      realmName: 'master',
    })

    try {
      console.log(`🔐 Authenticating admin client...`)
      console.log(`🔗 Auth URL: ${process.env.KEYCLOAK_URL}/realms/master/protocol/openid-connect/token`)
      
      // Add timeout to the auth call
      const authPromise = kcAdminClient.auth({
        username: process.env.KEYCLOAK_ADMIN_USERNAME || 'admin',
        password: process.env.KEYCLOAK_ADMIN_PASSWORD || 'admin',
        grantType: 'password',
        clientId: 'admin-cli',
      })
      
      // Set a 10-second timeout
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Authentication timeout after 10 seconds')), 10000)
      )
      
      await Promise.race([authPromise, timeoutPromise])
      console.log('✅ Keycloak admin client authenticated successfully')
      
    } catch (error) {
      console.error('❌ Failed to authenticate Keycloak admin client:', error)
      
      // Log detailed error information
      if (error instanceof Error) {
        console.error('❌ Error details:', {
          name: error.name,
          message: error.message,
          stack: error.stack?.substring(0, 300)
        })
      }
      
      // Check for network-related errors
      if (error && typeof error === 'object') {
        const errorObj = error as { 
          code?: string; 
          errno?: string; 
          syscall?: string; 
          address?: string; 
          port?: number; 
          type?: string; 
          cause?: unknown 
        }
        console.error('❌ Error object details:', {
          code: errorObj.code,
          errno: errorObj.errno,
          syscall: errorObj.syscall,
          address: errorObj.address,
          port: errorObj.port,
          type: errorObj.type,
          cause: errorObj.cause
        })
      }
      
      // Try to give more specific error messages
      let specificError = 'Unknown authentication error'
      if (error instanceof Error) {
        if (error.message.includes('fetch')) {
          specificError = 'Network error: Failed to connect to Keycloak server. Please check if Keycloak is running on http://localhost:8080'
        } else if (error.message.includes('timeout')) {
          specificError = 'Timeout error: Keycloak server is not responding'
        } else if (error.message.includes('401') || error.message.includes('Unauthorized')) {
          specificError = 'Authentication error: Invalid admin credentials'
        } else if (error.message.includes('Connection refused')) {
          specificError = 'Connection error: Keycloak server is not accessible'
        } else {
          specificError = error.message
        }
      }
      
      kcAdminClient = null
      throw new Error(`Failed to authenticate with Keycloak admin API: ${specificError}`)
    }
  // }

  return kcAdminClient
}

// Helper function to ensure fresh authentication
const ensureAuthenticated = async (adminClient: KcAdminClient) => {
  try {
    console.log(`🔍 Testing admin client connection...`)
    // Test the connection by trying to access the master realm
    const testResult = await adminClient.realms.findOne({ realm: 'master' })
    console.log(`✅ Admin client connection test successful`)
    return testResult
  } catch (error) {
    console.log('🔄 Re-authenticating admin client due to connection test failure...')
    console.error('Connection test error:', error)
    
    try {
      await adminClient.auth({
        username: process.env.KEYCLOAK_ADMIN_USERNAME || 'admin',
        password: process.env.KEYCLOAK_ADMIN_PASSWORD || 'admin',
        grantType: 'password',
        clientId: 'admin-cli',
      })
      console.log('✅ Re-authentication completed')
    } catch (reAuthError) {
      console.error('❌ Re-authentication failed:', reAuthError)
      throw reAuthError
    }
  }
}

export interface CreateRealmData {
  realmName: string
  displayName: string
  enabled: boolean
}

export interface CreateUserData {
  firstName: string
  lastName: string
  email: string
  username: string
  password: string
  enabled: boolean
}

export const createRealm = async (realmData: CreateRealmData) => {
  const adminClient = await getKeycloakAdminClient()
  
  try {
    // Ensure we're authenticated and in master realm context
    await ensureAuthenticated(adminClient)
    adminClient.setConfig({ realmName: 'master' })
    
    console.log(`🏗️ Creating realm: ${realmData.realmName}`)
    
    const realm = await adminClient.realms.create({
      realm: realmData.realmName,
      displayName: realmData.displayName,
      enabled: realmData.enabled,
      registrationAllowed: true,
      loginWithEmailAllowed: true,
      duplicateEmailsAllowed: false,
      resetPasswordAllowed: true,
      editUsernameAllowed: false,
      bruteForceProtected: true,
      // Set up default client for the realm
      clients: [
        {
          clientId: 'nextjs-app',
          enabled: true,
          publicClient: true, // Make it public for direct access grants
          redirectUris: ['http://localhost:3000/*'],
          webOrigins: ['http://localhost:3000'],
          standardFlowEnabled: true,
          implicitFlowEnabled: false,
          directAccessGrantsEnabled: true, // Enable direct access grants (password flow)
          serviceAccountsEnabled: false,
          authorizationServicesEnabled: false,
        }
      ]
    })
    
    console.log(`✅ Successfully created realm: ${realmData.realmName}`)
    
    // Verify the realm was created by checking if it exists
    const verificationAttempts = 3
    for (let i = 0; i < verificationAttempts; i++) {
      try {
        await adminClient.realms.findOne({ realm: realmData.realmName })
        console.log(`✅ Realm ${realmData.realmName} verified to exist`)
        break
      } catch {
        if (i === verificationAttempts - 1) {
          throw new Error(`Failed to verify realm creation: ${realmData.realmName}`)
        }
        console.log(`⏳ Waiting for realm ${realmData.realmName} to be available... (attempt ${i + 1})`)
        await new Promise(resolve => setTimeout(resolve, 1000)) // Wait 1 second
      }
    }
    
    return realm
  } catch (error) {
    console.error('❌ Error creating realm:', error)
    throw error
  }
}

export const createUserInRealm = async (realmName: string, userData: CreateUserData) => {
  const adminClient = await getKeycloakAdminClient()
  
  try {
    // Ensure we're authenticated
    await ensureAuthenticated(adminClient)
    
    console.log(`👤 Creating user ${userData.email} in realm: ${realmName}`)
    
    // Switch to the target realm
    adminClient.setConfig({
      realmName: realmName
    })
    
    // Verify we can access the realm before creating user
    try {
      const realmInfo = await adminClient.realms.findOne({ realm: realmName })
      if (!realmInfo) {
        throw new Error(`Realm ${realmName} not found`)
      }
      console.log(`✅ Confirmed access to realm: ${realmName}`)
    } catch (error) {
      console.error(`❌ Cannot access realm ${realmName}:`, error)
      throw new Error(`Realm ${realmName} not found or not accessible`)
    }
    
    // Create user
    const user = await adminClient.users.create({
      firstName: userData.firstName,
      lastName: userData.lastName,
      email: userData.email,
      username: userData.username,
      enabled: userData.enabled,
      emailVerified: true,
      credentials: [
        {
          type: 'password',
          value: userData.password,
          temporary: false,
        }
      ]
    })
    
    console.log(`✅ Successfully created user ${userData.email} in realm ${realmName}`)
    return user
  } catch (error) {
    console.error(`❌ Error creating user in realm ${realmName}:`, error)
    throw error
  }
}

export const checkRealmExists = async (realmName: string): Promise<boolean> => {
  console.log(`🔍 checkRealmExists called for realm: ${realmName}`)
  
  try {
    console.log(`🔧 Getting Keycloak admin client...`)
    const adminClient = await getKeycloakAdminClient()
    console.log(`✅ Admin client obtained successfully`)
    
    console.log(`🔧 Ensuring authentication...`)
    await ensureAuthenticated(adminClient)
    console.log(`✅ Admin client authentication verified`)
    
    console.log(`🔧 Setting context to master realm...`)
    adminClient.setConfig({ realmName: 'master' })
    console.log(`✅ Set admin client context to master realm`)
    
    console.log(`🔍 Attempting to find realm: ${realmName}`)
    console.log(`🌐 Using Keycloak URL: ${process.env.KEYCLOAK_URL}`)
    
    const realm = await adminClient.realms.findOne({ realm: realmName })
    console.log(`📡 API call completed. Raw result:`, realm)
    
    const exists = !!realm
    console.log(`📊 Realm ${realmName} exists: ${exists}`)
    
    if (exists) {
      console.log(`✅ Realm details:`, {
        id: realm.id,
        realm: realm.realm,
        enabled: realm.enabled,
        displayName: realm.displayName
      })
    } else {
      console.log(`❌ Realm "${realmName}" not found. This could mean:`)
      console.log(`   1. The realm doesn't exist`)
      console.log(`   2. There's a permissions issue`)
      console.log(`   3. The realm name doesn't match exactly`)
      
      // Let's also try to list all realms to see what's available
      try {
        console.log(`🔍 Fetching all available realms for debugging...`)
        const allRealms = await adminClient.realms.find()
        console.log(`📋 Available realms:`, allRealms.map(r => ({
          realm: r.realm,
          displayName: r.displayName,
          enabled: r.enabled
        })))
      } catch (listError) {
        console.error(`❌ Failed to list realms:`, listError)
      }
    }
    
    return exists
  } catch (error) {
    console.error(`❌ Error checking if realm ${realmName} exists:`, error)
    
    // Log additional error details for debugging
    if (error instanceof Error) {
      console.error(`Error details:`, {
        name: error.name,
        message: error.message,
        stack: error.stack?.substring(0, 500) // Truncate stack trace
      })
    }
    
    // Check if it's a specific Keycloak error
    if (error && typeof error === 'object' && 'response' in error) {
      const errorWithResponse = error as { response?: { status?: number; statusText?: string; url?: string; data?: unknown } }
      console.error(`HTTP Error:`, {
        status: errorWithResponse.response?.status,
        statusText: errorWithResponse.response?.statusText,
        url: errorWithResponse.response?.url,
        data: errorWithResponse.response?.data
      })
    }
    
    // Additional network/connection error details
    if (error && typeof error === 'object') {
      const errorObj = error as { 
        code?: string; 
        errno?: string; 
        syscall?: string; 
        address?: string; 
        port?: number 
      }
      if (errorObj.code) {
        console.error(`Error code: ${errorObj.code}`)
      }
      if (errorObj.errno) {
        console.error(`Error number: ${errorObj.errno}`)
      }
      if (errorObj.syscall) {
        console.error(`System call: ${errorObj.syscall}`)
      }
      if (errorObj.address) {
        console.error(`Address: ${errorObj.address}`)
      }
      if (errorObj.port) {
        console.error(`Port: ${errorObj.port}`)
      }
    }
    
    // Return false instead of throwing to allow the auth flow to continue with error handling
    return false
  }
}

export const checkUserExists = async (realmName: string, email: string): Promise<boolean> => {
  const adminClient = await getKeycloakAdminClient()
  
  try {
    await ensureAuthenticated(adminClient)
    adminClient.setConfig({
      realmName: realmName
    })
    
    const users = await adminClient.users.find({ email: email, exact: true })
    const exists = users.length > 0
    console.log(`🔍 User ${email} exists in realm ${realmName}: ${exists}`)
    return exists
  } catch (error) {
    console.error(`❌ Error checking if user ${email} exists in realm ${realmName}:`, error)
    return false
  }
}
