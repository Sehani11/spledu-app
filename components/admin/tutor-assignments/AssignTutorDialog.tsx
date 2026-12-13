'use client'

import { useState } from 'react'
import { Check, ChevronsUpDown, Loader2, Plus, X } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ProgrammeCombobox } from '@/components/shared/ProgrammeCombobox'

import { useAssignTutor } from '@/hooks/api/use-tutor-assignments'
import { type UserListItem, useUsers } from '@/hooks/api/use-users'
import { cn } from '@/lib/utils'

interface Programme {
  id: string
  title: string
}

export function AssignTutorDialog({ programmes }: { programmes: Programme[] }) {
  const [open, setOpen] = useState(false)
  const [tutorPopoverOpen, setTutorPopoverOpen] = useState(false)
  const [selectedTutorIds, setSelectedTutorIds] = useState<string[]>([])
  const [programmeId, setProgrammeId] = useState('')

  const { data: users } = useUsers()
  const assignTutor = useAssignTutor()

  const tutors = users?.filter((u: UserListItem) => u.role === 'tutor') ?? []

  function toggleTutor(id: string) {
    setSelectedTutorIds((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    )
  }

  function removeTutor(id: string) {
    setSelectedTutorIds((prev) => prev.filter((t) => t !== id))
  }

  async function handleSubmit() {
    if (selectedTutorIds.length === 0 || !programmeId) return

    for (const tutorId of selectedTutorIds) {
      await new Promise<void>((resolve) => {
        assignTutor.mutate(
          { tutorId, programmeId },
          { onSettled: () => resolve() }
        )
      })
    }

    setOpen(false)
    setSelectedTutorIds([])
    setProgrammeId('')
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v)
        if (!v) {
          setSelectedTutorIds([])
          setProgrammeId('')
        }
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Assign Tutor
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign Tutors to Course</DialogTitle>
          <DialogDescription>
            Select one or more tutors and a course to create assignments.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Multi-select tutors */}
          <div className="space-y-2">
            <Label>Tutors</Label>
            <Popover open={tutorPopoverOpen} onOpenChange={setTutorPopoverOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  className="w-full justify-between font-normal"
                >
                  {selectedTutorIds.length === 0
                    ? 'Select tutors...'
                    : `${selectedTutorIds.length} tutor${selectedTutorIds.length > 1 ? 's' : ''} selected`}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-full p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search tutors..." />
                  <CommandList>
                    <CommandEmpty>No tutors found.</CommandEmpty>
                    <CommandGroup>
                      {tutors.map((tutor: UserListItem) => (
                        <CommandItem
                          key={tutor.id}
                          value={`${tutor.name} ${tutor.email}`}
                          onSelect={() => toggleTutor(tutor.id)}
                        >
                          <Check
                            className={cn(
                              'mr-2 h-4 w-4 shrink-0',
                              selectedTutorIds.includes(tutor.id) ? 'opacity-100' : 'opacity-0'
                            )}
                          />
                          <span className="font-medium">{tutor.name}</span>
                          <span className="ml-2 text-xs text-muted-foreground">{tutor.email}</span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>

            {/* Selected tutor badges */}
            {selectedTutorIds.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {selectedTutorIds.map((id) => {
                  const tutor = tutors.find((t: UserListItem) => t.id === id)
                  if (!tutor) return null
                  return (
                    <Badge key={id} variant="secondary" className="gap-1 pr-1">
                      {tutor.name}
                      <button
                        type="button"
                        onClick={() => removeTutor(id)}
                        className="ml-0.5 rounded hover:bg-muted-foreground/20"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  )
                })}
              </div>
            )}
          </div>

          {/* Course selector */}
          <div className="space-y-2">
            <Label>Course</Label>
            <ProgrammeCombobox
              programmes={programmes}
              value={programmeId || null}
              onValueChange={(id) => setProgrammeId(id ?? '')}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={selectedTutorIds.length === 0 || !programmeId || assignTutor.isPending}
          >
            {assignTutor.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Assigning...
              </>
            ) : (
              `Assign ${selectedTutorIds.length > 1 ? `${selectedTutorIds.length} Tutors` : 'Tutor'}`
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
