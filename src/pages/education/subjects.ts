import { routes } from '@/routes/paths'
import type { IconName } from '@/components/ui/Icon'

// Only navigation belongs here; labels, counts and content come from the catalog API.
export function subjectPath(id: string) {
  if (id === 'hacking') return routes.education.hacking.root
  if (id === 'algorithms') return routes.education.algorithms.root
  return `/education/subjects/${encodeURIComponent(id)}`
}
export function subjectIcon(id: string): IconName { return id === 'hacking' ? 'network' : id === 'algorithms' ? 'list' : 'book' }
