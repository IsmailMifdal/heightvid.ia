import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'

/** Routes that have a real page in this mock-up. Everything else goes to the "coming soon" splat route. */
const BUILT_ROUTES = [
  '/',
  '/ai/image',
  '/ai/video',
  '/ai/video/reframe',
  '/image/edit',
  '/image/character',
  '/image/inpaint',
  '/image/remove-bg',
  '/upscale',
  '/apps/relight',
  '/audio',
  '/mcp',
  '/studios',
  '/studios/shorts',
  '/pricing',
  '/account',
  '/login',
] as const
type BuiltRoute = (typeof BUILT_ROUTES)[number]

function isBuilt(href: string): href is BuiltRoute {
  return (BUILT_ROUTES as readonly string[]).includes(href)
}

interface AppLinkProps {
  href: string
  className?: string
  children: ReactNode
  onClick?: () => void
}

export function AppLink({ href, className, children, onClick }: AppLinkProps) {
  if (isBuilt(href)) {
    return (
      <Link to={href} className={className} onClick={onClick} activeOptions={{ exact: href === '/' }}>
        {children}
      </Link>
    )
  }
  return (
    <Link to="/$" params={{ _splat: href.replace(/^\//, '') }} className={className} onClick={onClick}>
      {children}
    </Link>
  )
}
