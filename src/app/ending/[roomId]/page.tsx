'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export default function EndingPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const roomId = params.roomId as string;
  const endingId = searchParams.get('ending_id') || '';

  const [ending, setEnding] = useState<{
    title: string;
    narrative: string;
    is_victory: boolean;
    description: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Fetch ending data from the room
    const fetchEnding = async () => {
      try {
        const res = await fetch(`/api/rooms/${roomId}/ending?ending_id=${endingId}`);
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.ending) {
            setEnding(data.ending);
          }
        }
      } catch {
        // If ending API not available, use a default
      } finally {
        setLoading(false);
      }
    };
    fetchEnding();
  }, [roomId, endingId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-[#0f172a] to-[#1a1f3a]">
        <p className="text-slate-400 font-serif text-lg">翻到最后一页...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-[#0f172a] via-[#1a1f3a] to-[#0f172a] p-4">
      <div className="max-w-2xl w-full space-y-8">
        {/* Ending badge */}
        <div className="text-center space-y-4">
          <div className={`inline-block px-6 py-2 rounded-full border-2 ${
            ending?.is_victory ? 'border-amber-500 bg-amber-900/20' : 'border-red-500 bg-red-900/20'
          }`}>
            <span className={`font-cinzel text-lg tracking-wider ${
              ending?.is_victory ? 'text-amber-400' : 'text-red-400'
            }`}>
              {ending?.is_victory ? '胜利结局' : '落幕'}
            </span>
          </div>

          <h1 className="font-cinzel text-4xl md:text-5xl text-amber-500 tracking-wider">
            {ending?.title || '未知结局'}
          </h1>

          {ending?.description && (
            <p className="text-slate-400 font-serif">{ending.description}</p>
          )}
        </div>

        {/* Ending narrative */}
        <Card className="bg-[#1a1f3a]/80 border-amber-900/20">
          <CardContent className="py-6 px-6">
            <div className="narrative-text-dark whitespace-pre-wrap text-base leading-loose">
              {ending?.narrative || '故事至此结束。'}
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex flex-col items-center gap-3">
          <Button
            onClick={() => router.push('/')}
            className="bg-amber-600 hover:bg-amber-500 text-slate-900 font-serif font-semibold px-8 amber-glow"
          >
            开始新的故事
          </Button>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-slate-600 font-serif">
          感谢你的参与 · AI Story Foundry
        </p>
      </div>
    </div>
  );
}
