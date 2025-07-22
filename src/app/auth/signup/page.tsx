import RegistrationForm from '@/components/RegistrationForm'

export default function SignUpPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <h1 className="text-center text-3xl font-extrabold text-gray-900 mb-8">
          Welcome to Keycloak NextJS App
        </h1>
        <p className="text-center text-sm text-gray-600 mb-8">
          Create your account and company realm
        </p>
      </div>
      
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <RegistrationForm />
      </div>
    </div>
  )
}
