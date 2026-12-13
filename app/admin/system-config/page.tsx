'use client'

import { useEffect, useState } from 'react'
import { useRequireAuth } from '@/providers/AuthProvider'
import {
  AlertTriangle,
  Globe,
  Info,
  Plus,
  Settings2,
  Shield,
  ShieldCheck,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

import {
  useSystemConfig,
  useUpdateSystemConfig,
} from '@/hooks/api/use-system-config'

// ─── IP validation ────────────────────────────────────────────────────────────

const IP_REGEX =
  /^(\d{1,3}\.){3}\d{1,3}$|^([0-9a-fA-F]{0,4}:){2,7}[0-9a-fA-F]{0,4}$/

function isValidIp(ip: string): boolean {
  const trimmed = ip.trim()
  if (!IP_REGEX.test(trimmed)) return false
  // Extra check for IPv4 octets
  if (trimmed.includes('.')) {
    return trimmed
      .split('.')
      .every((oct) => parseInt(oct, 10) >= 0 && parseInt(oct, 10) <= 255)
  }
  return true
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminSystemConfigPage() {
  useRequireAuth(['admin'])

  const { data, isLoading } = useSystemConfig()
  const { mutate: updateConfig, isPending } = useUpdateSystemConfig()

  const [restrictEnabled, setRestrictEnabled] = useState(false)
  const [ips, setIps] = useState<string[]>([])
  const [ipInput, setIpInput] = useState('')
  const [ipError, setIpError] = useState('')
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  const [pendingRestrictValue, setPendingRestrictValue] = useState(false)

  // Sync state from server data
  useEffect(() => {
    if (!data) return
    setRestrictEnabled(data.restrict_enabled === 'true')
    try {
      const parsed = JSON.parse(data.whitelist_ips)
      if (Array.isArray(parsed)) setIps(parsed)
    } catch {
      setIps([])
    }
  }, [data])

  // ── Handlers ───────────────────────────────────────────────────────────────

  function handleToggleRestrict(checked: boolean) {
    setPendingRestrictValue(checked)
    setShowConfirmDialog(true)
  }

  function handleConfirmRestrict() {
    setRestrictEnabled(pendingRestrictValue)
    updateConfig({ restrict_enabled: pendingRestrictValue ? 'true' : 'false' })
    setShowConfirmDialog(false)
  }

  function handleCancelRestrict() {
    setPendingRestrictValue(false)
    setShowConfirmDialog(false)
  }

  function handleAddIp() {
    const trimmed = ipInput.trim()
    if (!trimmed) return

    if (!isValidIp(trimmed)) {
      setIpError('Please enter a valid IPv4 or IPv6 address.')
      return
    }

    if (ips.includes(trimmed)) {
      setIpError('This IP address is already in the whitelist.')
      return
    }

    const newIps = [...ips, trimmed]
    setIps(newIps)
    setIpInput('')
    setIpError('')
    updateConfig({ whitelist_ips: JSON.stringify(newIps) })
  }

  function handleRemoveIp(ip: string) {
    const newIps = ips.filter((i) => i !== ip)
    setIps(newIps)
    updateConfig({ whitelist_ips: JSON.stringify(newIps) })
  }

  function handleIpInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleAddIp()
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <TooltipProvider>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Settings2 className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              System Configuration
            </h1>
            <p className="body-text-sm text-muted-foreground mt-0.5">
              Manage site-wide settings such as access restrictions and
              maintenance mode.
            </p>
          </div>
        </div>

        {/* ── Site Restriction Card ─────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {restrictEnabled ? (
                  <ShieldCheck className="h-5 w-5 text-destructive" />
                ) : (
                  <Shield className="h-5 w-5 text-muted-foreground" />
                )}
                <div>
                  <CardTitle className="text-base">
                    Site Restriction (Maintenance Mode)
                  </CardTitle>
                  <CardDescription className="mt-0.5">
                    When enabled, the site shows a maintenance page to all
                    visitors. Whitelisted IPs retain full access.
                  </CardDescription>
                </div>
              </div>

              {isLoading ? (
                <Skeleton className="h-6 w-12 rounded-full" />
              ) : (
                <Switch
                  id="restrict-toggle"
                  checked={restrictEnabled}
                  onCheckedChange={handleToggleRestrict}
                  disabled={isPending}
                  aria-label="Toggle site restriction"
                />
              )}
            </div>
          </CardHeader>

          {restrictEnabled && (
            <>
              <Separator />
              <CardContent className="pt-5">
                <Alert variant="destructive" className="mb-5">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>Site is restricted</AlertTitle>
                  <AlertDescription>
                    All visitors without a whitelisted IP will see the
                    maintenance page. The admin panel remains accessible.
                  </AlertDescription>
                </Alert>
              </CardContent>
            </>
          )}
        </Card>

        {/* ── Confirm Restriction Dialog ────────────────────────────────── */}
        <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {pendingRestrictValue ? 'Enable Site Restriction?' : 'Disable Site Restriction?'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {pendingRestrictValue ? (
                  <div className="space-y-3">
                    <p>
                      This will put the site into maintenance mode. Visitors without a whitelisted IP address will see the maintenance page.
                    </p>
                  </div>
                ) : (
                  <p>
                    All visitors will regain access to the site. They will no longer see the maintenance page.
                  </p>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={handleCancelRestrict}>
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={handleConfirmRestrict}
                className={
                  pendingRestrictValue
                    ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
                    : ''
                }
              >
                {pendingRestrictValue ? 'Enable Restriction' : 'Disable Restriction'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* ── IP Whitelist Card ─────────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <Globe className="h-5 w-5 text-muted-foreground" />
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  IP Whitelist
                  {restrictEnabled && (
                    <Badge variant="secondary" className="text-xs">
                      Active
                    </Badge>
                  )}
                  {!restrictEnabled && (
                    <Badge variant="outline" className="text-xs text-muted-foreground">
                      Inactive (restriction off)
                    </Badge>
                  )}
                </CardTitle>
                <CardDescription className="mt-0.5">
                  Users connecting from these IP addresses will always have
                  access, even when the site is restricted.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <Separator />

          <CardContent className="pt-5 space-y-4">
            {/* Add IP input */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <Label htmlFor="ip-input" className="body-text-sm font-medium">
                  Add IP address
                </Label>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent side="right" className="max-w-60">
                    Enter the exact IPv4 (e.g. 203.0.113.42) or IPv6 address.
                    Press Enter or click Add.
                  </TooltipContent>
                </Tooltip>
              </div>

              <div className="flex gap-2">
                <Input
                  id="ip-input"
                  value={ipInput}
                  onChange={(e) => {
                    setIpInput(e.target.value)
                    setIpError('')
                  }}
                  onKeyDown={handleIpInputKeyDown}
                  placeholder="e.g. 203.0.113.42"
                  className="max-w-xs font-mono text-sm"
                  disabled={isPending}
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAddIp}
                  disabled={isPending || !ipInput.trim()}
                >
                  <Plus className="h-4 w-4 mr-1.5" />
                  Add
                </Button>
              </div>

              {ipError && (
                <p className="body-text-xs text-destructive">{ipError}</p>
              )}
            </div>

            {/* IP list */}
            {isLoading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-9 w-full max-w-sm" />
                ))}
              </div>
            ) : ips.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center rounded-lg border border-dashed border-border">
                <WifiOff className="h-8 w-8 text-muted-foreground/50 mb-2" />
                <p className="body-text-sm text-muted-foreground font-medium">
                  No whitelisted IPs
                </p>
                <p className="body-text-xs text-muted-foreground/70 mt-1">
                  {restrictEnabled
                    ? 'No one will have access until you add IPs.'
                    : 'Add IPs that should always have access when restriction is on.'}
                </p>
              </div>
            ) : (
              <ul className="space-y-2">
                {ips.map((ip) => (
                  <li
                    key={ip}
                    className="flex items-center justify-between gap-3 rounded-md border border-border bg-muted/30 px-3 py-2 max-w-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Wifi className="h-3.5 w-3.5 shrink-0 text-primary" />
                      <span className="font-mono text-sm truncate">{ip}</span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => handleRemoveIp(ip)}
                      disabled={isPending}
                      aria-label={`Remove ${ip}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Info note */}
        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>How it works</AlertTitle>
          <AlertDescription>
            Changes take effect within ~30 seconds (config is cached briefly in
            the middleware). The admin panel at{' '}
            <code className="bg-muted px-1 py-0.5 rounded text-xs">/admin</code>{' '}
            is always accessible regardless of restriction status.
          </AlertDescription>
        </Alert>
      </div>
    </TooltipProvider>
  )
}
