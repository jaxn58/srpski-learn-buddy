import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export type PageFolderTab = {
  value: string;
  label: string;
};

type PageFolderTabsProps = {
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  items: PageFolderTab[];
  className?: string;
};

/** Folder-style page tabs from the approved profile / AI Buddy mockup. */
export function PageFolderTabs({
  value,
  onValueChange,
  label,
  items,
  className,
}: PageFolderTabsProps) {
  return (
    <Tabs value={value} onValueChange={onValueChange} className={cn("gap-0", className)}>
      <TabsList
        aria-label={label}
        className={cn(
          "flex h-auto w-full items-end justify-start gap-2 rounded-none bg-transparent p-0",
          "border-b-[1.5px] border-[color:var(--line)]",
          "max-md:gap-0.5"
        )}
      >
        {items.map((item) => (
          <TabsTrigger
            key={item.value}
            value={item.value}
            className={cn(
              "relative -mb-[1.5px] h-auto flex-none rounded-none rounded-t-[12px] border-0 border-b-[3px] border-transparent",
              "bg-transparent px-[22px] py-[11px] font-heading text-base font-bold text-[color:var(--ink-soft)] shadow-none",
              "hover:text-[color:var(--ink)]",
              "data-[state=active]:border-b-[color:var(--red)] data-[state=active]:bg-[color:var(--paper)]",
              "data-[state=active]:font-extrabold data-[state=active]:text-[color:var(--ink)] data-[state=active]:shadow-none",
              "max-md:min-w-0 max-md:flex-1 max-md:px-2 max-md:py-2.5 max-md:text-[15px]"
            )}
          >
            {item.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
