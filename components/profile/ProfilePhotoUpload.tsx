'use client'

import { useRef, useState } from 'react'

import { Camera, Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'

import { useDeleteAvatar, useUploadAvatar } from '@/hooks/api/use-users'

import { ALLOWED_IMAGE_TYPES, MAX_FILE_SIZE_BYTES } from '@/lib/constants/storage'

interface ProfilePhotoUploadProps {
  currentPhotoUrl: string | null
  fallbackInitials: string
  onAvatarChange?: (newUrl: string | null) => void
}

export function ProfilePhotoUpload({
  currentPhotoUrl,
  fallbackInitials,
  onAvatarChange,
}: ProfilePhotoUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const uploadMutation = useUploadAvatar()
  const deleteMutation = useDeleteAvatar()

  const isUploading = uploadMutation.isPending
  const isDeleting = deleteMutation.isPending

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    // Client-side validation
    if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
      toast.error('Invalid file type. Please use JPEG, PNG, GIF, or WebP.')
      return
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      toast.error('File too large. Maximum size is 10MB.')
      return
    }

    // Show preview
    const reader = new FileReader()
    reader.onload = (event) => {
      setPreview(event.target?.result as string)
    }
    reader.readAsDataURL(file)

    // Upload
    uploadMutation.mutate(file, {
      onSuccess: (data) => {
        toast.success('Profile photo updated')
        setPreview(null)
        onAvatarChange?.(data.profilePhotoUrl)
      },
      onError: (error) => {
        toast.error(error.message)
        setPreview(null)
      },
    })

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  function handleDelete() {
    deleteMutation.mutate(undefined, {
      onSuccess: () => {
        toast.success('Profile photo removed')
        onAvatarChange?.(null)
      },
      onError: (error) => {
        toast.error(error.message)
      },
    })
  }

  const displayUrl = preview || currentPhotoUrl

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative">
        <Avatar className="h-24 w-24">
          {displayUrl && <AvatarImage src={displayUrl} alt="Profile photo" />}
          <AvatarFallback className="bg-primary heading-7 text-primary-foreground">
            {fallbackInitials}
          </AvatarFallback>
        </Avatar>
        {(isUploading || isDeleting) && (
          <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50">
            <Loader2 className="h-6 w-6 animate-spin text-white" />
          </div>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        className="hidden"
        onChange={handleFileSelect}
        disabled={isUploading}
      />

      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading || isDeleting}
        >
          <Camera className="mr-1.5 h-4 w-4" />
          {currentPhotoUrl ? 'Change' : 'Upload'}
        </Button>

        {currentPhotoUrl && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDelete}
            disabled={isUploading || isDeleting}
          >
            <Trash2 className="mr-1.5 h-4 w-4" />
            Remove
          </Button>
        )}
      </div>
    </div>
  )
}
