'use client'

import { useState } from 'react'

import { CheckCircle, UserMinus, Users, X } from 'lucide-react'

import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import {
  useAllTutors,
  useAssignTutor,
  useDeleteAssignment,
  useToggleAssignment,
  useTutorAssignments,
} from '@/hooks/api/use-tutor-assignments'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  programmeId: string
  programmeTitle: string
}

const TutorAssignmentDialog = ({ open, onOpenChange, programmeId, programmeTitle }: Props) => {
  const [selectedTutorId, setSelectedTutorId] = useState('')

  const { data: assignments = [], isLoading: loadingAssignments } = useTutorAssignments({
    programmeId,
  })
  const { data: allTutors = [], isLoading: loadingTutors } = useAllTutors()

  const assignTutor = useAssignTutor()
  const toggleAssignment = useToggleAssignment()
  const deleteAssignment = useDeleteAssignment()

  const assignedTutorIds = new Set(assignments.map((a) => a.tutorId))
  const availableTutors = allTutors.filter((t) => !assignedTutorIds.has(t.id))

  const handleAssign = () => {
    if (!selectedTutorId) return
    assignTutor.mutate(
      { tutorId: selectedTutorId, programmeId },
      {
        onSuccess: () => {
          setSelectedTutorId('')
          onOpenChange(false)
        },
      }
    )
  }

  const isLoading = loadingAssignments || loadingTutors

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Manage Tutors
          </DialogTitle>
          <DialogDescription>{programmeTitle}</DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="py-8">
            <LoadingSpinner />
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Assigned tutors */}
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium">
                Assigned Tutors{' '}
                <span className="text-muted-foreground font-normal">({assignments.length})</span>
              </p>

              {assignments.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border py-6 text-center text-sm text-muted-foreground">
                  No tutors assigned yet.
                </p>
              ) : (
                <div className="flex flex-col gap-1">
                  {assignments.map((assignment) => (
                    <div
                      key={assignment.id}
                      className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm"
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="font-medium truncate">{assignment.tutor.fullName}</span>
                        <span className="text-xs text-muted-foreground truncate">
                          {assignment.tutor.email}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge
                          variant={assignment.isActive ? 'active' : 'destructive'}
                          className="text-xs"
                        >
                          {assignment.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          title={assignment.isActive ? 'Deactivate' : 'Activate'}
                          disabled={toggleAssignment.isPending}
                          onClick={() => toggleAssignment.mutate(assignment.id)}
                        >
                          {assignment.isActive ? (
                            <UserMinus className="h-3.5 w-3.5" />
                          ) : (
                            <CheckCircle className="h-3.5 w-3.5" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          title="Remove"
                          disabled={deleteAssignment.isPending}
                          onClick={() => deleteAssignment.mutate(assignment.id)}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Assign new tutor */}
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium">Assign a Tutor</p>
              {availableTutors.length === 0 ? (
                <p className="text-sm text-muted-foreground">All tutors are already assigned.</p>
              ) : (
                <div className="flex gap-2">
                  <Select value={selectedTutorId} onValueChange={setSelectedTutorId}>
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="Select a tutor..." />
                    </SelectTrigger>
                    <SelectContent>
                      {availableTutors.map((tutor) => (
                        <SelectItem key={tutor.id} value={tutor.id}>
                          {tutor.fullName} — {tutor.email}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    disabled={!selectedTutorId || assignTutor.isPending}
                    onClick={handleAssign}
                  >
                    Assign
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default TutorAssignmentDialog
