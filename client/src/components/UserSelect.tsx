import { useState, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface UserOption {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
}

interface UserSelectProps {
  value: string;
  onValueChange: (name: string) => void;
  placeholder?: string;
  className?: string;
  "data-testid"?: string;
}

export default function UserSelect({
  value,
  onValueChange,
  placeholder = "Select person...",
  className,
  "data-testid": testId,
}: UserSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const { data: users = [] } = useQuery<UserOption[]>({
    queryKey: ["/api/users/list"],
  });

  useEffect(() => {
    if (open && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const filtered = users.filter((u) => {
    if (!search) return true;
    const s = search.toLowerCase();
    const fullName = `${u.firstName} ${u.lastName}`.toLowerCase();
    return fullName.includes(s) || u.email.toLowerCase().includes(s);
  });

  const displayName = value || "";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "justify-between font-normal text-sm h-8 px-3",
            !value && "text-muted-foreground",
            className,
          )}
          data-testid={testId}
        >
          <span className="truncate">{displayName || placeholder}</span>
          <div className="flex items-center gap-0.5 ml-1 shrink-0">
            {value && (
              <span
                className="h-4 w-4 flex items-center justify-center rounded-sm hover:bg-accent cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onValueChange("");
                }}
              >
                <X className="h-3 w-3" />
              </span>
            )}
            <ChevronsUpDown className="h-3 w-3 opacity-50" />
          </div>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[260px] p-0" align="start">
        <div className="p-2 border-b">
          <Input
            ref={inputRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className="h-8 text-sm"
            data-testid={testId ? `${testId}-search` : undefined}
          />
        </div>
        <div className="max-h-[200px] overflow-y-auto p-1">
          {filtered.length === 0 && (
            <p className="text-center text-xs text-muted-foreground py-3">No users found</p>
          )}
          {filtered.map((u) => {
            const fullName = `${u.firstName} ${u.lastName}`.trim();
            const isSelected = value === fullName;
            return (
              <button
                key={u.id}
                className={cn(
                  "w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left hover:bg-accent cursor-pointer text-sm",
                  isSelected && "bg-accent",
                )}
                onClick={() => {
                  onValueChange(fullName);
                  setOpen(false);
                  setSearch("");
                }}
                data-testid={testId ? `${testId}-option-${u.id}` : undefined}
              >
                <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center text-primary text-[10px] font-bold shrink-0">
                  {(u.firstName || "?")[0]}{(u.lastName || "?")[0]}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{fullName}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{u.email}</p>
                </div>
                {isSelected && <Check className="h-3 w-3 shrink-0 text-primary" />}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
