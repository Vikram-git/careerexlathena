export async function register() {
  // Intentionally empty: avoid pulling native argon2 into the instrumentation
  // webpack graph. Admin seed runs lazily from /api/auth/login.
}
