export function pathForUser(user) {
  if (!user) return '/login'
  if (user.role === 'shift') return '/shift'
  if (user.role === 'chief') return '/chief'
  if (user.role === 'hr') return '/hr'
  return '/login'
}
