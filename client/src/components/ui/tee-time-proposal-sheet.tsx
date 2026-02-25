import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Course } from '@shared/schema';

export interface TeeTimeFormValues {
  courseId?: number;
  courseName: string;
  date: string;
  note?: string;
}

interface TeeTimeProposalSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (values: TeeTimeFormValues) => void | Promise<void>;
  courses: Course[];
  initialCourseName?: string;
  initialDate?: string;
  title?: string;
  ctaLabel?: string;
}

export function TeeTimeProposalSheet({
  isOpen,
  onClose,
  onSubmit,
  courses,
  initialCourseName,
  initialDate,
  title = 'Propose a Tee Time',
  ctaLabel = 'Send Proposal',
}: TeeTimeProposalSheetProps) {
  const [courseQuery, setCourseQuery] = useState(initialCourseName || '');
  const [selectedCourseId, setSelectedCourseId] = useState<number | undefined>(undefined);
  const [date, setDate] = useState(initialDate || '');
  const [note, setNote] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setCourseQuery(initialCourseName || '');
    setDate(initialDate || '');
    setNote('');
    setSelectedCourseId(undefined);
    setShowSuggestions(false);
    setIsSubmitting(false);
  }, [initialCourseName, initialDate, isOpen]);

  const filteredCourses = useMemo(() => {
    if (!courseQuery) return courses.slice(0, 10);
    return courses.filter((c) => c.name.toLowerCase().includes(courseQuery.toLowerCase())).slice(0, 10);
  }, [courses, courseQuery]);

  const handleSubmit = async () => {
    if (isSubmitting) return;

    const courseName = selectedCourseId
      ? courses.find((c) => c.id === selectedCourseId)?.name || courseQuery
      : courseQuery;

    if (!courseName || !date) {
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        courseId: selectedCourseId,
        courseName,
        date,
        note: note.trim() || undefined,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Choose a course, date, and time to propose to your match.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Course</label>
            <Input
              value={courseQuery}
              onChange={(e) => {
                setCourseQuery(e.target.value);
                setSelectedCourseId(undefined);
                setShowSuggestions(true);
              }}
              onFocus={() => setShowSuggestions(true)}
              placeholder="Search or type a course"
              className="w-full"
            />
            {showSuggestions && filteredCourses.length > 0 && courseQuery !== courses.find((c) => c.id === selectedCourseId)?.name && (
              <div className="mt-2 border rounded-md max-h-40 overflow-y-auto bg-white">
                {filteredCourses.map((course) => (
                  <button
                    key={course.id}
                    type="button"
                    className="w-full text-left px-3 py-2 hover:bg-gray-100 text-sm"
                    onClick={() => {
                      setSelectedCourseId(course.id);
                      setCourseQuery(course.name);
                      setShowSuggestions(false);
                    }}
                  >
                    {course.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Date & Time</label>
            <Input
              type="datetime-local"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Note (optional)</label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full border border-gray-300 rounded-md p-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              rows={3}
              placeholder="Add context, e.g. preferred tee box or pace"
            />
          </div>

          <div className="flex gap-3">
            <Button
              type="button"
              variant="outline"
              className="flex-1 border-emerald-200 text-emerald-700 hover:bg-emerald-50"
              onClick={() => {
                if (typeof document !== 'undefined') {
                  (document.activeElement as HTMLElement | null)?.blur();
                }
              }}
            >
              Done
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!courseQuery || !date || isSubmitting}
              className="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white"
            >
              {isSubmitting ? 'Sending...' : ctaLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

