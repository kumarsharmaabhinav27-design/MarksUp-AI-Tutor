import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  useListTutorSubjects,
  useGetTutorExamTips,
  useCreateTutorConversation,
  getListTutorConversationsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Layout } from "@/components/layout";
import { Sparkles, BookOpen, Lightbulb, ArrowRight, Calculator, FlaskConical, Globe, Languages, type LucideIcon } from "lucide-react";

const iconMap: Record<string, LucideIcon> = {
  calculator: Calculator,
  "flask-conical": FlaskConical,
  "book-open": BookOpen,
  globe: Globe,
  languages: Languages,
};

export default function Home() {
  const [_, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { data: subjects, isLoading: isLoadingSubjects } = useListTutorSubjects();
  const { data: tips, isLoading: isLoadingTips } = useGetTutorExamTips();
  const createConversation = useCreateTutorConversation();

  const handleStartSession = (subjectName: string) => {
    createConversation.mutate(
      {
        data: {
          title: `New ${subjectName} Doubt`,
          subject: subjectName,
        },
      },
      {
        onSuccess: (newConv) => {
          queryClient.invalidateQueries({
            queryKey: getListTutorConversationsQueryKey(),
          });
          setLocation(`/chat/${newConv.id}`);
        },
      }
    );
  };

  return (
    <Layout>
      <div className="flex-1 overflow-auto bg-background/50">
        <div className="max-w-4xl mx-auto p-6 md:p-10">
          <div className="mb-12 text-center md:text-left space-y-4">
            <h1 className="text-3xl md:text-5xl font-serif font-bold text-foreground tracking-tight">
              Ready to crush your board exams?
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl">
              I'm your personal study companion. Pick a subject below, tell me what you're stuck on, and we'll break it down together step-by-step.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <div className="md:col-span-2 space-y-6">
              <h2 className="text-xl font-semibold flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-primary" />
                Pick a Subject
              </h2>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {isLoadingSubjects ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-24 w-full rounded-xl" />
                  ))
                ) : (
                  subjects?.map((subject) => (
                    <Card
                      key={subject.id}
                      className="p-5 flex items-center justify-between hover:border-primary/50 hover:shadow-md transition-all cursor-pointer group bg-card"
                      onClick={() => handleStartSession(subject.name)}
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-xl">
                          {(() => {
                            const Icon = iconMap[subject.icon] || BookOpen;
                            return <Icon className="w-5 h-5 text-primary" />;
                          })()}
                        </div>
                        <div>
                          <h3 className="font-semibold text-lg group-hover:text-primary transition-colors">
                            {subject.name}
                          </h3>
                        </div>
                      </div>
                      <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors transform group-hover:translate-x-1" />
                    </Card>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-6">
              <h2 className="text-xl font-semibold flex items-center gap-2">
                <Lightbulb className="w-5 h-5 text-amber-500" />
                Exam Tips
              </h2>
              
              <div className="space-y-4">
                {isLoadingTips ? (
                  Array.from({ length: 2 }).map((_, i) => (
                    <Skeleton key={i} className="h-32 w-full rounded-xl" />
                  ))
                ) : (
                  tips?.slice(0, 3).map((tip) => (
                    <Card key={tip.id} className="p-4 bg-gradient-to-br from-amber-50/50 to-orange-50/50 dark:from-amber-950/20 dark:to-orange-950/20 border-amber-200/50 dark:border-amber-900/50 shadow-sm">
                      <div className="flex items-start gap-3">
                        <Sparkles className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                        <div>
                          <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-500 block mb-1">
                            {tip.category} • {tip.subject}
                          </span>
                          <p className="text-sm text-foreground/90 leading-relaxed">
                            {tip.tip}
                          </p>
                        </div>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
