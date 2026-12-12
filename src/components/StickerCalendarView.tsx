"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DrinkEntry } from "@/types/drink";
import { RatingStampBadge, SourceStamp, TempStamp } from "@/components/InkStamp";
import { EmptyCupSketch } from "@/components/EmptyCupSketch";

interface StickerCalendarViewProps {
  drinks: DrinkEntry[];
  onSelectDrink: (drink: DrinkEntry) => void;
}

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

function getDateKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export function StickerCalendarView({
  drinks,
  onSelectDrink,
}: StickerCalendarViewProps) {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  const drinksByDay = useMemo(() => {
    const map = new Map<string, DrinkEntry[]>();
    for (const d of drinks) {
      const key = getDateKey(d.drankAt);
      const arr = map.get(key) || [];
      arr.push(d);
      map.set(key, arr);
    }
    return map;
  }, [drinks]);

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDayOfMonth.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{
      day: number | null;
      dateKey: string | null;
      items: DrinkEntry[];
    }> = [];

    for (let i = 0; i < startWeekday; i++) {
      cells.push({ day: null, dateKey: null, items: [] });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = `${viewYear}-${String(viewMonth + 1).padStart(
        2,
        "0"
      )}-${String(day).padStart(2, "0")}`;
      cells.push({
        day,
        dateKey,
        items: drinksByDay.get(dateKey) || [],
      });
    }
    return cells;
  }, [viewYear, viewMonth, drinksByDay]);

  const monthDrinkCount = useMemo(() => {
    return calendarCells.reduce((sum, c) => sum + c.items.length, 0);
  }, [calendarCells]);

  const selectedDayDrinks = selectedDayKey
    ? drinksByDay.get(selectedDayKey) || []
    : [];

  const goPrevMonth = () => {
    setSelectedDayKey(null);
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    setSelectedDayKey(null);
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const todayKey = getDateKey(today.toISOString());

  return (
    <div className="px-4 pt-3 pb-36">
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="font-typewriter text-[10px] tracking-[0.18em] text-[#8d7967] uppercase">
            DRINK STICKER CALENDAR
          </p>
          <h2 className="font-typewriter text-lg font-bold text-[#2b2119]">
            {viewYear} 年 {viewMonth + 1} 月
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="font-typewriter text-[11px] text-[#b93829] mr-1">
            {monthDrinkCount} 枚贴纸
          </span>
          <button
            type="button"
            onClick={goPrevMonth}
            className="w-7 h-7 rounded-full border border-[#2b2119]/25 bg-[#faf1e2] flex items-center justify-center text-[#4a3a2d] hover:bg-[#2b2119] hover:text-[#f6ead6] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={goNextMonth}
            className="w-7 h-7 rounded-full border border-[#2b2119]/25 bg-[#faf1e2] flex items-center justify-center text-[#4a3a2d] hover:bg-[#2b2119] hover:text-[#f6ead6] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
        {WEEKDAYS.map((w) => (
          <span
            key={w}
            className="font-typewriter text-[10px] text-[#8a7664] py-1"
          >
            {w}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 rounded-xl border border-[#2b2119]/20 bg-[#faf1e2]/65 p-1.5">
        {calendarCells.map((cell, idx) => {
          if (!cell.day || !cell.dateKey) {
            return <div key={`empty-${idx}`} className="aspect-[1/1.2]" />;
          }

          const firstDrink = cell.items[0];
          const isToday = cell.dateKey === todayKey;
          const isSelected = cell.dateKey === selectedDayKey;
          const stickerUrl = firstDrink?.illustrationUrl || null;
          const photoUrl = firstDrink?.photos?.[0] || null;

          return (
            <button
              key={cell.dateKey}
              type="button"
              onClick={() => {
                if (cell.items.length > 0) {
                  setSelectedDayKey(cell.dateKey);
                } else {
                  setSelectedDayKey(null);
                }
              }}
              className={[
                "relative aspect-[1/1.22] rounded-lg border flex flex-col items-center justify-between p-1 transition-all",
                cell.items.length > 0
                  ? "cursor-pointer hover:border-[#b93829]/60"
                  : "cursor-default",
                isSelected
                  ? "border-[#b93829] bg-[#b93829]/10 ring-1 ring-[#b93829]/40"
                  : isToday
                  ? "border-[#2b2119]/50 bg-[#f6ead6]"
                  : "border-[#2b2119]/10 bg-[#f6ead6]/55",
              ].join(" ")}
            >
              <span
                className={[
                  "font-typewriter text-[10px] leading-none self-start",
                  isToday ? "text-[#b93829] font-bold" : "text-[#8a7664]",
                ].join(" ")}
              >
                {cell.day}
              </span>

              {firstDrink ? (
                <div className="relative w-full flex-1 flex items-center justify-center overflow-hidden">
                  {stickerUrl ? (
                    <img
                      src={stickerUrl}
                      alt={firstDrink.name}
                      className="w-10 h-10 object-contain watercolor-blend scale-105"
                    />
                  ) : photoUrl ? (
                    <img
                      src={photoUrl}
                      alt={firstDrink.name}
                      className="w-8 h-8 rounded-sm object-cover border border-[#2b2119]/15"
                    />
                  ) : (
                    <EmptyCupSketch temp={firstDrink.temp} compact />
                  )}
                  {cell.items.length > 1 && (
                    <span className="absolute -top-0.5 right-0 rounded-full bg-[#b93829] px-1 text-[8px] font-typewriter text-white leading-tight">
                      ×{cell.items.length}
                    </span>
                  )}
                </div>
              ) : (
                <div className="flex-1" />
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4">
        {selectedDayKey && selectedDayDrinks.length > 0 ? (
          <div className="space-y-2.5">
            <p className="font-typewriter text-xs font-bold text-[#5e4c3e]">
              {selectedDayKey} 收集的饮品（{selectedDayDrinks.length}）
            </p>
            {selectedDayDrinks.map((drink) => (
              <div
                key={drink.id}
                onClick={() => onSelectDrink(drink)}
                className="rounded-xl border border-[#2b2119]/18 bg-[#faf1e2]/85 p-3 flex items-center gap-3 cursor-pointer hover:border-[#2b2119]/45 transition-colors"
              >
                <div className="w-14 h-14 shrink-0 flex items-center justify-center">
                  {drink.illustrationUrl ? (
                    <img
                      src={drink.illustrationUrl}
                      alt={drink.name}
                      className="w-full h-full object-contain watercolor-blend"
                    />
                  ) : drink.photos[0] ? (
                    <img
                      src={drink.photos[0]}
                      alt={drink.name}
                      className="w-12 h-12 rounded-md object-cover border border-[#2b2119]/15"
                    />
                  ) : (
                    <EmptyCupSketch temp={drink.temp} compact />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <SourceStamp source={drink.source} size="xs" />
                    <TempStamp temp={drink.temp} tilted={false} size="xs" />
                    <RatingStampBadge stamp={drink.ratingStamp} compact />
                  </div>
                  <p className="font-typewriter text-sm font-bold text-[#2b2119] truncate">
                    {drink.name}
                  </p>
                  {drink.tastingNote && (
                    <p className="text-xs text-[#6e5c4d] truncate italic mt-0.5">
                      {drink.tastingNote}
                    </p>
                  )}
                </div>
                {drink.price !== undefined && (
                  <span className="font-typewriter text-xs font-bold text-[#b93829] shrink-0">
                    ¥{drink.price}
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-center font-typewriter text-[11px] text-[#9c8876] py-3">
            点一点有饮品贴纸的日期，翻看那天的饮品记忆
          </p>
        )}
      </div>
    </div>
  );
}
