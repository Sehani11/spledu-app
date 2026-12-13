import { UserDisplayRole } from '@/types'

interface Props {
  role: UserDisplayRole | string | undefined
}

function UserBadge({ role }: Props) {
  return (
    <span
      className={`inline-flex rounded-full px-4 py-1 text-xs font-medium text-badge-foreground ${
        role?.toLocaleLowerCase() === 'admin'
          ? 'bg-badge-admin'
          : role?.toLocaleLowerCase() === 'corporate'
            ? 'bg-badge-corporate'
            : 'bg-badge'
      }`}
    >
      {role}
    </span>
  )
}

export default UserBadge
