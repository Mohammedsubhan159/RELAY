import type { User } from '../../types';

const PALETTE = [
  'bg-brand-100 text-brand-700',
  'bg-purple-100 text-purple-700',
  'bg-pink-100 text-pink-700',
  'bg-green-100 text-green-700',
  'bg-amber-100 text-amber-700',
  'bg-cyan-100 text-cyan-700',
];

function colorForUser(id: string) {
  const index = id.charCodeAt(id.length - 1) % PALETTE.length;
  return PALETTE[index];
}

interface AvatarProps {
  user: User;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showOnline?: boolean;
}

const sizeClasses = {
  xs: 'w-6 h-6 text-xs',
  sm: 'w-8 h-8 text-xs',
  md: 'w-9 h-9 text-sm',
  lg: 'w-11 h-11 text-base',
};

export function Avatar({ user, size = 'md', showOnline = false }: AvatarProps) {
  return (
    <div className="relative inline-flex flex-shrink-0">
      <div
        className={`${sizeClasses[size]} ${colorForUser(user.id)} rounded-full flex items-center justify-center font-semibold select-none`}
        title={user.name}
      >
        {user.avatar ?? user.name.slice(0, 2).toUpperCase()}
      </div>
      {showOnline && (
        <span
          className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${user.online ? 'bg-green-500' : 'bg-surface-300'}`}
        />
      )}
    </div>
  );
}

interface AvatarGroupProps {
  users: User[];
  max?: number;
  size?: AvatarProps['size'];
}

export function AvatarGroup({ users, max = 3, size = 'sm' }: AvatarGroupProps) {
  const visible = users.slice(0, max);
  const overflow = users.length - max;
  return (
    <div className="flex -space-x-2">
      {visible.map((u) => (
        <div key={u.id} className="ring-2 ring-white rounded-full">
          <Avatar user={u} size={size} />
        </div>
      ))}
      {overflow > 0 && (
        <div
          className={`${sizeClasses[size]} bg-surface-200 text-surface-600 rounded-full ring-2 ring-white flex items-center justify-center text-xs font-semibold`}
        >
          +{overflow}
        </div>
      )}
    </div>
  );
}
