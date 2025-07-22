# Keycloak NextJS App

A modern authentication solution built with Next.js, NextAuth.js, and Keycloak that provides dynamic realm creation for multi-tenant applications.

## Features

- **Dynamic Realm Creation**: Automatically creates Keycloak realms for each company during registration
- **Secure Authentication**: Enterprise-grade security with Keycloak and NextAuth.js integration
- **Multi-tenant Ready**: Perfect for SaaS applications with isolated company environments
- **Modern UI**: Built with Tailwind CSS for a beautiful and responsive interface
- **Form Validation**: Comprehensive client and server-side validation with Zod
- **TypeScript**: Full TypeScript support for better development experience

## Prerequisites

- Node.js 18+ 
- Keycloak server running on `http://localhost:8080`
- PostgreSQL (optional, for persistent storage)

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Configuration

Create a `.env.local` file in the root directory:

```env
# NextAuth.js configuration
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-nextauth-secret-key-here

# Keycloak configuration
KEYCLOAK_URL=http://localhost:8080
KEYCLOAK_REALM=master
KEYCLOAK_CLIENT_ID=admin-cli
KEYCLOAK_CLIENT_SECRET=your-keycloak-client-secret

# Keycloak Admin credentials
KEYCLOAK_ADMIN_USERNAME=admin
KEYCLOAK_ADMIN_PASSWORD=admin

# Public Keycloak configuration (for client-side)
NEXT_PUBLIC_KEYCLOAK_URL=http://localhost:8080
NEXT_PUBLIC_KEYCLOAK_CLIENT_ID=nextjs-app

# Database URL (optional)
DATABASE_URL=postgresql://username:password@localhost:5432/keycloak_nextjs
```

### 3. Start Keycloak

Make sure Keycloak is running on `http://localhost:8080` with:
- Admin username: `admin`
- Admin password: `admin`

You can run Keycloak using Docker:

```bash
docker run -p 8080:8080 -e KEYCLOAK_ADMIN=admin -e KEYCLOAK_ADMIN_PASSWORD=admin quay.io/keycloak/keycloak:latest start-dev
```

### 4. Start the Application

```bash
npm run dev
```

The application will be available at `http://localhost:3000`.

## How It Works

### Registration Flow

1. **User Registration**: Users fill out the registration form with:
   - First Name
   - Last Name
   - Email
   - Password
   - Company Name

2. **Realm Creation**: The application automatically:
   - Converts the company name to a valid realm name (lowercase, no spaces)
   - Creates a new Keycloak realm for the company
   - Sets up default configurations for the realm

3. **User Creation**: Creates the user within the newly created realm

### Login Flow

1. **Company Selection**: Users enter their company name to identify the correct realm
2. **Keycloak Authentication**: Redirects to the appropriate Keycloak realm for authentication
3. **Token Management**: NextAuth.js handles token management and session state

## API Endpoints

### `POST /api/register`

Handles user registration and realm creation.

**Request Body:**
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@company.com",
  "password": "securepassword",
  "companyName": "My Company"
}
```

**Response:**
```json
{
  "message": "User registered successfully",
  "realmName": "my-company",
  "companyName": "My Company",
  "userId": "user-id"
}
```

## Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── auth/[...nextauth]/
│   │   │   └── route.ts          # NextAuth.js configuration
│   │   └── register/
│   │       └── route.ts          # Registration API endpoint
│   ├── auth/
│   │   ├── signin/
│   │   │   └── page.tsx          # Sign in page
│   │   └── signup/
│   │       └── page.tsx          # Sign up page
│   ├── globals.css               # Global styles
│   ├── layout.tsx                # Root layout
│   └── page.tsx                  # Home page
├── components/
│   ├── RegistrationForm.tsx      # Registration form component
│   └── SignInForm.tsx            # Sign in form component
└── lib/
    └── keycloak-admin.ts         # Keycloak admin client utilities
```

## Technologies Used

- **Next.js 14**: React framework with App Router
- **NextAuth.js**: Authentication library
- **Keycloak**: Identity and access management
- **Tailwind CSS**: Utility-first CSS framework
- **TypeScript**: Type-safe JavaScript
- **React Hook Form**: Form handling and validation
- **Zod**: Schema validation
- **Keycloak Admin Client**: Keycloak management SDK

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues and questions:
1. Check the existing issues on GitHub
2. Create a new issue with detailed information
3. Provide steps to reproduce any bugs

## Security

This application handles authentication and user data. Always:
- Use strong passwords for Keycloak admin accounts
- Keep environment variables secure
- Use HTTPS in production
- Regularly update dependencies
- Follow security best practices for production deployments
