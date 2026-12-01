import { Navigate, useLocation } from 'react-router-dom'
import { routes } from './paths'

export function LegacyAlumniRedirect() {
  const location = useLocation()
  const suffix = location.pathname.slice(routes.community.legacyEmployment.length)

  return <Navigate replace to={{
    pathname: `${routes.community.alumni}${suffix}`,
    search: location.search,
    hash: location.hash,
  }} state={location.state} />
}
