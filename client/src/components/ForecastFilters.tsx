import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Filter,
  Settings2,
  Search,
  Check,
  Minus,
} from "lucide-react";

export interface MultiSelectFilterProps {
  label: string;
  filterKey: string;
  options: string[];
  selected: string[];
  onChange: (key: string, values: string[]) => void;
}

export const MultiSelectFilter = ({ label, filterKey, options, selected, onChange }: MultiSelectFilterProps) => {
  const [search, setSearch] = useState("");
  const filtered = options.filter(o => o.toLowerCase().includes(search.toLowerCase()));
  const hasSelection = selected.length > 0;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant={hasSelection ? "default" : "outline"}
          size="sm"
          className={`h-8 gap-1.5 text-xs ${hasSelection ? "bg-primary/10 text-primary border-primary/30 hover:bg-primary/20" : ""}`}
          data-testid={`filter-trigger-${filterKey}`}
        >
          <Filter className="h-3 w-3" />
          {label}
          {hasSelection && (
            <Badge variant="secondary" className="ml-1 h-4 px-1 text-[10px] rounded-full">
              {selected.length}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[240px] p-0" align="start">
        <div className="p-2 border-b">
          <div className="flex items-center gap-2 px-2 py-1 rounded-md bg-muted/50">
            <Search className="h-3.5 w-3.5 text-muted-foreground" />
            <input
              className="flex-1 text-sm bg-transparent border-none outline-none placeholder:text-muted-foreground"
              placeholder={`Search ${label.toLowerCase()}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              data-testid={`filter-search-${filterKey}`}
            />
          </div>
        </div>
        <div className="max-h-[240px] overflow-y-auto p-1">
          {filtered.length > 0 && (
            <button
              className="w-full flex items-center gap-2 px-2 py-1.5 text-sm rounded-sm hover:bg-muted/80 text-left border-b mb-1 pb-1.5 font-medium text-primary"
              onClick={() => {
                const allFilteredSelected = filtered.every(o => selected.includes(o));
                if (allFilteredSelected) {
                  onChange(filterKey, selected.filter(s => !filtered.includes(s)));
                } else {
                  const merged = new Set([...selected, ...filtered]);
                  onChange(filterKey, Array.from(merged));
                }
              }}
              data-testid={`filter-select-all-${filterKey}`}
            >
              <div className={`h-4 w-4 rounded-sm border flex items-center justify-center ${filtered.every(o => selected.includes(o)) ? "bg-primary border-primary" : filtered.some(o => selected.includes(o)) ? "bg-primary/50 border-primary" : "border-muted-foreground/30"}`}>
                {filtered.every(o => selected.includes(o)) && <Check className="h-3 w-3 text-primary-foreground" />}
                {!filtered.every(o => selected.includes(o)) && filtered.some(o => selected.includes(o)) && <Minus className="h-3 w-3 text-primary-foreground" />}
              </div>
              <span>{filtered.every(o => selected.includes(o)) ? "Deselect All" : "Select All"}{search ? ` (${filtered.length})` : ""}</span>
            </button>
          )}
          {filtered.length === 0 ? (
            <div className="px-3 py-2 text-sm text-muted-foreground">No matches</div>
          ) : (
            filtered.map(option => {
              const isSelected = selected.includes(option);
              return (
                <button
                  key={option}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 text-sm rounded-sm hover:bg-muted/80 text-left ${isSelected ? "bg-primary/5" : ""}`}
                  onClick={() => {
                    const next = isSelected
                      ? selected.filter(s => s !== option)
                      : [...selected, option];
                    onChange(filterKey, next);
                  }}
                  data-testid={`filter-option-${filterKey}-${option}`}
                >
                  <div className={`h-4 w-4 rounded-sm border flex items-center justify-center ${isSelected ? "bg-primary border-primary" : "border-muted-foreground/30"}`}>
                    {isSelected && <Check className="h-3 w-3 text-primary-foreground" />}
                  </div>
                  <span className="truncate">{option}</span>
                </button>
              );
            })
          )}
        </div>
        {hasSelection && (
          <div className="p-2 border-t">
            <Button
              variant="ghost"
              size="sm"
              className="w-full h-7 text-xs"
              onClick={() => onChange(filterKey, [])}
              data-testid={`filter-clear-${filterKey}`}
            >
              Clear selection
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};

export interface FilterCustomizerProps {
  allColumns: { key: string; label: string }[];
  visibleFilters: string[];
  onToggle: (key: string) => void;
}

export const FilterCustomizer = ({ allColumns, visibleFilters, onToggle }: FilterCustomizerProps) => {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" data-testid="button-customize-filters">
          <Settings2 className="h-3 w-3" />
          Customize
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[260px] p-0" align="end">
        <div className="p-3 border-b">
          <h4 className="text-sm font-medium">Visible Filters</h4>
          <p className="text-xs text-muted-foreground mt-0.5">Choose which filters to display</p>
        </div>
        <div className="max-h-[320px] overflow-y-auto p-2">
          {allColumns.map(col => {
            const isVisible = visibleFilters.includes(col.key);
            return (
              <button
                key={col.key}
                className="w-full flex items-center gap-2.5 px-2 py-2 text-sm rounded-sm hover:bg-muted/80 text-left"
                onClick={() => onToggle(col.key)}
                data-testid={`customize-filter-${col.key}`}
              >
                <div className={`h-4 w-4 rounded-sm border flex items-center justify-center ${isVisible ? "bg-primary border-primary" : "border-muted-foreground/30"}`}>
                  {isVisible && <Check className="h-3 w-3 text-primary-foreground" />}
                </div>
                <span>{col.label}</span>
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
};
