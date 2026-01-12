import { useState, useEffect } from 'react';
import { X, Search, Check } from 'lucide-react';
import { Button } from './button';
import { Input } from './input';
import { Label } from './label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './select';
import { FilterOptions } from './filter-button';

interface FilterPanelProps {
  currentFilters?: FilterOptions;
  onFiltersChange: (filters: FilterOptions) => void;
  onClose: () => void;
}

const COMMON_OCCUPATIONS = [
  'Software Engineer',
  'Doctor',
  'Teacher',
  'Lawyer',
  'Business Owner',
  'Student',
  'Architect',
  'Designer',
  'Consultant',
  'Sales',
  'Marketing',
  'Finance',
  'Healthcare',
  'Education',
  'Other'
];

const AVAILABLE_CITIES = [
  'New York, NY',
  'San Francisco, CA',
  'Austin, TX',
  'Chicago, IL',
  'Los Angeles, CA',
  'Boston, MA',
  'Miami, FL',
  'Seattle, WA',
  'Denver, CO',
  'Portland, OR',
  'Nashville, TN',
  'Atlanta, GA'
];

export function FilterPanel({ currentFilters = {}, onFiltersChange, onClose }: FilterPanelProps) {
  const [filters, setFilters] = useState<FilterOptions>(currentFilters);
  const [customOccupation, setCustomOccupation] = useState(() => {
    // Initialize custom occupation if it's not a preset option
    if (currentFilters.occupation && !COMMON_OCCUPATIONS.includes(currentFilters.occupation)) {
      return currentFilters.occupation;
    }
    return '';
  });
  const [cityInput, setCityInput] = useState(currentFilters.city || '');
  const [showCityDropdown, setShowCityDropdown] = useState(false);
  const [showOccupationInput, setShowOccupationInput] = useState(false);

  useEffect(() => {
    onFiltersChange(filters);
  }, [filters, onFiltersChange]);

  const updateFilter = (key: keyof FilterOptions, value: string) => {
    const newFilters = { ...filters };
    if (value === '' || value === 'any') {
      delete newFilters[key];
    } else {
      newFilters[key] = value;
    }
    setFilters(newFilters);
  };

  const handleOccupationChange = (value: string) => {
    if (value === 'custom') {
      setShowOccupationInput(true);
      // Don't update filter yet - wait for user input
    } else {
      updateFilter('occupation', value);
      setCustomOccupation('');
      setShowOccupationInput(false);
    }
  };

  const handleCitySelect = (city: string) => {
    setCityInput(city);
    updateFilter('city', city);
    setShowCityDropdown(false);
  };

  const handleCityInputChange = (value: string) => {
    setCityInput(value);
    updateFilter('city', value);
    setShowCityDropdown(value.length > 0);
  };

  const handleCustomOccupationSubmit = () => {
    if (customOccupation.trim()) {
      updateFilter('occupation', customOccupation.trim());
      setShowOccupationInput(false);
    }
  };

  const clearAllFilters = () => {
    setFilters({});
    setCustomOccupation('');
    setCityInput('');
    setShowCityDropdown(false);
    setShowOccupationInput(false);
    // Clear saved filters from localStorage
    try {
      localStorage.removeItem('birdie-filters');
    } catch (error) {
      console.warn('Failed to clear filters from localStorage:', error);
    }
  };

  const filteredCities = AVAILABLE_CITIES.filter(city =>
    city.toLowerCase().includes(cityInput.toLowerCase())
  );

  const activeFilterCount = Object.keys(filters).length;

  return (
    <div className="bg-white rounded-lg shadow-xl border border-gray-200 p-4 max-w-[440px] mx-auto relative z-40">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">Filter Matches</h3>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          className="h-8 w-8 p-0"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Active filters indicator */}
      {activeFilterCount > 0 && (
        <div className="mb-4 p-2 bg-primary/10 rounded-md">
          <p className="text-sm text-primary font-medium">
            {activeFilterCount} filter{activeFilterCount > 1 ? 's' : ''} active
          </p>
        </div>
      )}

      {/* Filter options */}
      <div className="space-y-4">
        {/* City Filter */}
        <div className="space-y-2 relative">
          <Label htmlFor="city-filter" className="text-sm font-medium">
            City
          </Label>
          <div className="relative">
            <Input
              id="city-filter"
              placeholder="Enter city name"
              value={cityInput}
              onChange={(e) => handleCityInputChange(e.target.value)}
              onFocus={() => setShowCityDropdown(cityInput.length > 0)}
              onBlur={() => setTimeout(() => setShowCityDropdown(false), 200)}
              className={`w-full ${filters.city ? 'bg-green-50 border-green-300' : ''}`}
            />
            {filters.city && (
              <Check className="absolute right-3 top-3 h-4 w-4 text-green-600" />
            )}
            {showCityDropdown && filteredCities.length > 0 && (
              <div className="absolute top-full left-0 right-0 z-20 bg-white border border-gray-200 rounded-md shadow-lg max-h-48 overflow-y-auto mt-1">
                {filteredCities.map((city) => (
                  <button
                    key={city}
                    className="w-full text-left px-3 py-2 hover:bg-gray-50 focus:bg-gray-50 focus:outline-none"
                    onClick={() => handleCitySelect(city)}
                  >
                    {city}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Skill Level Filter */}
        <div className="space-y-2">
          <Label htmlFor="skill-level-filter" className="text-sm font-medium">
            Skill Level
          </Label>
          <Select
            value={filters.skillLevel || 'any'}
            onValueChange={(value) => updateFilter('skillLevel', value)}
          >
            <SelectTrigger className={filters.skillLevel ? 'bg-green-50 border-green-300' : ''}>
              <div className="flex items-center justify-between w-full">
                <SelectValue placeholder="Any skill level" />
                {filters.skillLevel && (
                  <Check className="h-4 w-4 text-green-600" />
                )}
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any skill level</SelectItem>
              <SelectItem value="Beginner">Beginner</SelectItem>
              <SelectItem value="Intermediate">Intermediate</SelectItem>
              <SelectItem value="Advanced">Advanced</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Gender Filter */}
        <div className="space-y-2">
          <Label htmlFor="gender-filter" className="text-sm font-medium">
            Gender
          </Label>
          <Select
            value={filters.gender || 'any'}
            onValueChange={(value) => updateFilter('gender', value)}
          >
            <SelectTrigger className={filters.gender ? 'bg-green-50 border-green-300' : ''}>
              <div className="flex items-center justify-between w-full">
                <SelectValue placeholder="Any gender" />
                {filters.gender && (
                  <Check className="h-4 w-4 text-green-600" />
                )}
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any gender</SelectItem>
              <SelectItem value="male">Male</SelectItem>
              <SelectItem value="female">Female</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Occupation Filter */}
        <div className="space-y-2">
          <Label htmlFor="occupation-filter" className="text-sm font-medium">
            Occupation
          </Label>
          <Select
            value={
              filters.occupation && !COMMON_OCCUPATIONS.includes(filters.occupation) ? 'custom' :
              (filters.occupation || 'any')
            }
            onValueChange={handleOccupationChange}
          >
            <SelectTrigger className={filters.occupation ? 'bg-green-50 border-green-300' : ''}>
              <div className="flex items-center justify-between w-full">
                <SelectValue placeholder="Any occupation" />
                {filters.occupation && (
                  <Check className="h-4 w-4 text-green-600" />
                )}
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any occupation</SelectItem>
              {COMMON_OCCUPATIONS.map((occupation) => (
                <SelectItem key={occupation} value={occupation}>
                  {occupation}
                </SelectItem>
              ))}
              <SelectItem value="custom">Custom...</SelectItem>
            </SelectContent>
          </Select>

          {/* Custom occupation input */}
          {(showOccupationInput || (filters.occupation && !COMMON_OCCUPATIONS.includes(filters.occupation))) && (
            <div className="flex items-center space-x-2 mt-2">
              <Input
                placeholder="Enter custom occupation"
                value={customOccupation}
                onChange={(e) => setCustomOccupation(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    handleCustomOccupationSubmit();
                  }
                }}
                className={`flex-1 ${customOccupation.trim() && filters.occupation === customOccupation.trim() ? 'bg-green-50 border-green-300' : ''}`}
              />
              {customOccupation.trim() && filters.occupation === customOccupation.trim() && (
                <Check className="h-4 w-4 text-green-600" />
              )}
            </div>
          )}
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex space-x-2 mt-6">
        <Button
          variant="outline"
          onClick={clearAllFilters}
          disabled={activeFilterCount === 0}
          className="flex-1"
        >
          Clear All
        </Button>
        <Button
          onClick={onClose}
          className="flex-1"
        >
          Apply Filters
        </Button>
      </div>
    </div>
  );
}
