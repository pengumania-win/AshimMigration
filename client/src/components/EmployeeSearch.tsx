import { useState, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandInput, CommandList, CommandEmpty, CommandItem } from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { ChevronsUpDown, X, User } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmployeeResult {
  id: number;
  fullName: string | null;
  emailPrimaryWork: string | null;
  workerId: string | null;
  businessTitle: string | null;
}

interface EmployeeSearchProps {
  value: string;
  email?: string;
  workerId?: string;
  onChange: (name: string, email: string, workerId: string) => void;
  placeholder?: string;
  className?: string;
  size?: "sm" | "default";
  "data-testid"?: string;
}

export function EmployeeSearch({
  value,
  email,
  workerId,
  onChange,
  placeholder = "Search employee...",
  className,
  size = "default",
  "data-testid": testId,
}: EmployeeSearchProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const { data: results = [] } = useQuery<EmployeeResult[]>({
    queryKey: ["/api/employees/search", search],
    queryFn: async () => {
      if (search.length < 1) return [];
      const res = await apiRequest("GET", `/api/employees/search?q=${encodeURIComponent(search)}`);
      return res.json();
    },
    enabled: search.length >= 1 && open,
    staleTime: 30000,
  });

  const handleSelect = (emp: EmployeeResult) => {
    onChange(emp.fullName || "", emp.emailPrimaryWork || "", emp.workerId || "");
    setOpen(false);
    setSearch("");
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange("", "", "");
    setSearch("");
  };

  const isSmall = size === "sm";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "justify-between font-normal",
            isSmall ? "h-7 text-xs px-2" : "h-8 text-sm px-3",
            !value && "text-muted-foreground",
            className
          )}
          data-testid={testId}
        >
          <span className="truncate flex-1 text-left">
            {value ? (
              <span className="flex items-center gap-1.5">
                <User className={cn("shrink-0", isSmall ? "size-3" : "size-3.5")} />
                <span className="truncate">{value}</span>
                {email && (
                  <span className="text-muted-foreground truncate hidden sm:inline">({email})</span>
                )}
              </span>
            ) : (
              placeholder
            )}
          </span>
          <span className="flex items-center gap-0.5 ml-1 shrink-0">
            {value && (
              <span
                onClick={handleClear}
                className="hover:bg-muted rounded p-0.5 cursor-pointer"
              >
                <X className={isSmall ? "size-3" : "size-3.5"} />
              </span>
            )}
            <ChevronsUpDown className={cn("opacity-50", isSmall ? "size-3" : "size-3.5")} />
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[320px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            ref={inputRef}
            placeholder="Type a name or email..."
            value={search}
            onValueChange={setSearch}
            className="h-9"
          />
          <CommandList>
            <CommandEmpty className="py-4 text-center text-sm text-muted-foreground">
              {search.length < 1 ? "Type to search employees..." : "No employees found."}
            </CommandEmpty>
            {results.map((emp) => (
              <CommandItem
                key={emp.id}
                value={String(emp.id)}
                onSelect={() => handleSelect(emp)}
                className="cursor-pointer"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <User className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="font-medium text-sm truncate">{emp.fullName || "Unknown"}</span>
                  </div>
                  <div className="flex items-center gap-2 ml-5.5 text-xs text-muted-foreground">
                    {emp.emailPrimaryWork && <span className="truncate">{emp.emailPrimaryWork}</span>}
                    {emp.workerId && <span className="shrink-0">#{emp.workerId}</span>}
                    {emp.businessTitle && <span className="truncate hidden sm:inline">· {emp.businessTitle}</span>}
                  </div>
                </div>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
