import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  MessageSquare,
  Plus,
  Trash2,
  Menu,
  GraduationCap,
  School,
} from "lucide-react";
import {
  useListTutorConversations,
  useDeleteTutorConversation,
  getListTutorConversationsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useMode } from "@/context/mode-context";

export function Layout({ children }: { children: React.ReactNode }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [location] = useLocation();

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden">
      <aside className="hidden md:flex w-72 flex-col border-r border-border bg-sidebar text-sidebar-foreground">
        <SidebarContent currentPath={location} />
      </aside>

      <div className="md:hidden fixed top-0 left-0 right-0 h-14 border-b border-border bg-white flex items-center px-4 z-50 justify-between">
        <div className="flex items-center gap-2">
          <img src="/logo.png" alt="MarkUp" className="w-7 h-7 object-contain" />
          <span className="font-bold text-lg text-[#0c2a5e]">MarkUp Tutor</span>
        </div>
        <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon">
              <Menu className="w-5 h-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0">
            <SidebarContent
              currentPath={location}
              onNavigate={() => setIsMobileMenuOpen(false)}
            />
          </SheetContent>
        </Sheet>
      </div>

      <main className="flex-1 flex flex-col h-full overflow-hidden pt-14 md:pt-0">
        {children}
      </main>
    </div>
  );
}

function SidebarContent({
  currentPath,
  onNavigate,
}: {
  currentPath: string;
  onNavigate?: () => void;
}) {
  const { data: conversations, isLoading } = useListTutorConversations();
  const deleteConversation = useDeleteTutorConversation();
  const queryClient = useQueryClient();
  const { mode, setMode } = useMode();

  const handleDelete = (id: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    deleteConversation.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({
            queryKey: getListTutorConversationsQueryKey(),
          });
        },
      }
    );
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-border/50 space-y-4">
        <Link
          href="/"
          className="flex items-center gap-3"
          onClick={onNavigate}
        >
          <img src="/logo.png" alt="MarkUp" className="w-10 h-10 object-contain" />
          <span className="font-bold text-xl text-[#0c2a5e] tracking-tight">
            MarkUp Tutor
          </span>
        </Link>

        {/* Mode Toggle */}
        <div className="flex rounded-lg border border-border overflow-hidden text-sm font-medium">
          <button
            onClick={() => setMode("school")}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 transition-colors ${
              mode === "school"
                ? "bg-primary text-white"
                : "text-muted-foreground hover:bg-muted"
            }`}
          >
            <School className="w-3.5 h-3.5" />
            School
          </button>
          <button
            onClick={() => setMode("college")}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 transition-colors ${
              mode === "college"
                ? "bg-primary text-white"
                : "text-muted-foreground hover:bg-muted"
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            College
          </button>
        </div>

        <Button
          asChild
          className="w-full justify-start gap-2 shadow-sm font-medium"
        >
          <Link href="/" onClick={onNavigate}>
            <Plus className="w-4 h-4" />
            New Session
          </Link>
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
            Recent Sessions
          </h3>
          <div className="space-y-1">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="w-full h-10 rounded-md" />
              ))
            ) : conversations?.length === 0 ? (
              <p className="text-sm text-muted-foreground px-2 py-4 text-center">
                No sessions yet. Start asking!
              </p>
            ) : (
              conversations?.map((conv) => {
                const isActive = currentPath === `/chat/${conv.id}`;
                return (
                  <Link
                    key={conv.id}
                    href={`/chat/${conv.id}`}
                    onClick={onNavigate}
                    className={`group flex items-center justify-between px-3 py-2.5 rounded-md text-sm transition-colors ${
                      isActive
                        ? "bg-primary/10 text-primary font-medium"
                        : "text-sidebar-foreground hover:bg-sidebar-accent"
                    }`}
                  >
                    <div className="flex items-center gap-2 overflow-hidden">
                      <MessageSquare className="w-4 h-4 shrink-0 opacity-70" />
                      <span className="truncate">{conv.title}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 group-hover:opacity-100 hover:text-destructive transition-opacity"
                      onClick={(e) => handleDelete(conv.id, e)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      </ScrollArea>

      <div className="p-4 border-t border-border/50 text-center">
        <p className="text-xs text-muted-foreground font-medium tracking-wide">
          By Abhinav
        </p>
      </div>
    </div>
  );
}
