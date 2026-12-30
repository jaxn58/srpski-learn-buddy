import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Info, CheckCircle, CheckCircle2, Award, Unlock, Lightbulb, Target, BarChart3, Check, Calendar, RotateCcw, Star, Activity } from "lucide-react";
import { ProgressMark } from "@/components/illustrations/featureMarks";

interface GamificationModalProps {
  trigger?: React.ReactNode;
}

export function GamificationModal({ trigger }: GamificationModalProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" size="sm" className="min-h-11 gap-2">
            <Info className="h-4 w-4" />
            How does XP work?
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-5xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl flex items-center gap-2">
            Gamification System - XP & Rewards
          </DialogTitle>
          <DialogDescription>
            Learn how my Progressive XP System rewards your learning progress
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-6 py-4">
          {/* Progressive XP System */}
          <div>
            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <ProgressMark className="h-5 w-[1.54rem]" />
              Progressive XP System
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              Based on Spaced Repetition: The more you practice, the more XP you earn!
            </p>
            <div className="space-y-3">
              <div className="flex items-center gap-3 rounded-[10px] border border-[color:var(--line-soft)] bg-[color:var(--green-soft)] p-3">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[color:var(--paper)]">
                  <CheckCircle className="h-5 w-5 text-[color:var(--green)]" />
                </div>
                <div className="flex-1">
                  <div className="font-semibold text-[color:var(--ink)]">First Time Correct</div>
                  <div className="text-sm text-muted-foreground">+5 XP - Great start!</div>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-[10px] border border-[color:var(--line-soft)] bg-[color:var(--blue-soft)] p-3">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[color:var(--paper)]">
                  <CheckCircle2 className="h-5 w-5 text-[color:var(--blue)]" />
                </div>
                <div className="flex-1">
                  <div className="font-semibold text-[color:var(--ink)]">Second Time Correct</div>
                  <div className="text-sm text-muted-foreground">+10 XP - You're learning!</div>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-[10px] border border-[color:var(--line-soft)] bg-[color:var(--gold-soft)] p-3">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[color:var(--paper)]">
                  <Award className="h-5 w-5 text-[color:var(--gold-deep)]" />
                </div>
                <div className="flex-1">
                  <div className="font-semibold text-[color:var(--ink)]">Third Time Correct (Mastered!)</div>
                  <div className="text-sm text-muted-foreground">+20 XP - Word mastered!</div>
                </div>
              </div>
            </div>
            <div className="mt-4 rounded-[10px] border border-[color:var(--line-soft)] bg-[color:var(--bg)] p-4">
              <div className="mb-2 font-semibold text-[color:var(--ink)]">Total per Word/Exercise: 35 XP</div>
              <div className="text-sm text-muted-foreground">
                Master a word or exercise completely to earn all 35 XP! (5 + 10 + 20)
              </div>
            </div>
          </div>

          {/* How to Unlock the Next Unit - NEW */}
          <div className="rounded-[16px] border border-[color:var(--line-soft)] bg-[color:var(--paper)] p-4">
            <h3 className="mb-3 flex items-center gap-2 text-lg font-semibold">
              <Unlock className="h-5 w-5 text-[color:var(--gold-deep)]" />
              How to Unlock the Next Unit
            </h3>
            <div className="space-y-2 text-sm">
              <p className="text-muted-foreground mb-3">
                To unlock the next unit, you need to complete your current unit:
              </p>
              <div className="space-y-2">
                <div className="flex items-start gap-2">
                  <Check className="mt-0.5 h-5 w-5 flex-shrink-0 text-[color:var(--gold-deep)]" />
                  <span><strong>Answer all vocabulary words correctly at least once</strong> (1/3 for Mastery)</span>
                </div>
                <div className="flex items-start gap-2">
                  <Check className="mt-0.5 h-5 w-5 flex-shrink-0 text-[color:var(--gold-deep)]" />
                  <span><strong>Complete all unit exercises</strong></span>
                </div>
              </div>
              <div className="mt-3 rounded-[10px] border border-[color:var(--line-soft)] bg-[color:var(--bg)] p-3">
                <p className="text-sm text-muted-foreground">
                  <strong>Note:</strong> You don't need to master everything (3x correct) to unlock the next unit - just answer everything once!
                </p>
              </div>
            </div>
          </div>

          {/* Why Progressive XP? */}
          <div>
            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-[color:var(--blue)]" />
              Why Progressive XP?
            </h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-start gap-2">
                <Check className="h-4 w-4 text-[color:var(--green)] flex-shrink-0 mt-0.5" />
                <span><strong>Immediate Feedback:</strong> See your progress instantly after each correct answer</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="h-4 w-4 text-[color:var(--green)] flex-shrink-0 mt-0.5" />
                <span><strong>Spaced Repetition Bonus:</strong> Harder repetitions = More XP</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="h-4 w-4 text-[color:var(--green)] flex-shrink-0 mt-0.5" />
                <span><strong>Motivating:</strong> Watch your XP grow as you learn</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="h-4 w-4 text-[color:var(--green)] flex-shrink-0 mt-0.5" />
                <span><strong>Fair:</strong> Rewards long-term learning, not just quick answers</span>
              </li>
            </ul>
          </div>

          {/* Example */}
          <div className="rounded-[16px] border border-[color:var(--line-soft)] bg-[color:var(--paper)] p-4">
            <h3 className="mb-3 flex items-center gap-2 text-lg font-semibold">
              <BarChart3 className="h-5 w-5 text-[color:var(--blue)]" />
              Example: Unit 1 (23 Words)
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>23 words × 3 repetitions</span>
                <span className="font-semibold">69 practice sessions</span>
              </div>
              <div className="flex justify-between">
                <span>1st time (23 × 5 XP)</span>
                <span className="font-semibold">+115 XP</span>
              </div>
              <div className="flex justify-between">
                <span>2nd time (23 × 10 XP)</span>
                <span className="font-semibold">+230 XP</span>
              </div>
              <div className="flex justify-between">
                <span>3rd time - Mastered! (23 × 20 XP)</span>
                <span className="font-semibold">+460 XP</span>
              </div>
              <div className="flex justify-between border-t border-[color:var(--line-soft)] pt-2 text-lg font-bold text-[color:var(--ink)]">
                <span>Total Possible XP:</span>
                <span>805 XP! 🎉</span>
              </div>
            </div>
          </div>

          {/* Tips */}
          <div>
            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <Target className="h-5 w-5 text-[color:var(--green)]" />
              Pro Tips
            </h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-start gap-2">
                <Calendar className="mt-0.5 h-4 w-4 flex-shrink-0 text-[color:var(--blue)]" />
                <span>Practice daily for best results - consistency is key!</span>
              </li>
              <li className="flex items-start gap-2">
                <RotateCcw className="mt-0.5 h-4 w-4 flex-shrink-0 text-[color:var(--ink-soft)]" />
                <span>Review words multiple times to earn maximum XP</span>
              </li>
              <li className="flex items-start gap-2">
                <Star className="mt-0.5 h-4 w-4 flex-shrink-0 text-[color:var(--gold-deep)]" />
                <span>Master all words in a unit to unlock full XP potential</span>
              </li>
              <li className="flex items-start gap-2">
                <Activity className="h-4 w-4 text-[color:var(--green)] flex-shrink-0 mt-0.5" />
                <span>Watch your XP grow - every correct answer counts!</span>
              </li>
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
