import { useState } from 'react';
import { Filter, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from './button';
import { FilterPanel } from './filter-panel';

interface FilterButtonProps {
  currentFilters?: FilterOptions;
  onFiltersChange?: (filters: FilterOptions) => void;
  isPremium?: boolean;
  onPremiumRequired?: () => void;
}

export interface FilterOptions {
  city?: string;
  skillLevel?: string;
  gender?: string;
  occupation?: string;
}

export function FilterButton({
  currentFilters = {},
  onFiltersChange,
  isPremium = true,
  onPremiumRequired,
}: FilterButtonProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const handleFiltersChange = (filters: FilterOptions) => {
    onFiltersChange?.(filters);
  };

  const handleClose = () => {
    setIsExpanded(false);
  };

  return (
    <div className="relative">
      {/* Backdrop overlay when filter panel is open */}
      {isExpanded && (
        <div
          className="fixed inset-0 bg-black/50 z-10"
          onClick={handleClose}
        />
      )}

      <Button
        onClick={() => {
          if (!isPremium) {
            onPremiumRequired?.();
            return;
          }
          setIsExpanded(!isExpanded);
        }}
        variant="outline"
        className="w-full max-w-[440px] mx-auto bg-white/90 backdrop-blur-sm border-gray-200 shadow-sm hover:shadow-md transition-all duration-200"
      >
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center">
            <Filter className="h-4 w-4 mr-2 text-primary" />
            <span className="text-sm font-medium">Filter Matches</span>
          </div>
          {isExpanded ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </div>
      </Button>

      {isExpanded && (
        <div className="fixed inset-0 z-30 flex items-start justify-center pt-24 px-4">
          <div className="w-full max-w-[440px]">
            <FilterPanel
              currentFilters={currentFilters}
              onFiltersChange={handleFiltersChange}
              onClose={handleClose}
            />
          </div>
        </div>
      )}
    </div>
  );
}
