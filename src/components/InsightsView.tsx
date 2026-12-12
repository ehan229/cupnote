"use client";

import { useMemo } from "react";
import { Bean, ChevronRight, MapPin, Store } from "lucide-react";
import { BeanItem, DrinkEntry, PRESET_CATEGORIES } from "@/types/drink";
import { buildStoreMapUrl } from "@/lib/image-utils";
import { EmptyCupSketch } from "@/components/EmptyCupSketch";

interface InsightsViewProps {
  drinks: DrinkEntry[];
  beans: BeanItem[];
  onSelectDrink: (drink: DrinkEntry) => void;
  onFilterByStore: (storeName: string) => void;
  onOpenBeanLibrary: () => void;
}

export function InsightsView({
  drinks,
  beans,
  onSelectDrink,
  onFilterByStore,
  onOpenBeanLibrary,
}: InsightsViewProps) {
  const stats = useMemo(() => {
    const total = drinks.length;
    const homemade = drinks.filter((d) => d.source === "homemade").length;
    const cafe = drinks.filter((d) => d.source === "cafe").length;
    const totalSpend = drinks.reduce((acc, d) => acc + (d.price || 0), 0);

    const nowMonth = new Date().toISOString().slice(0, 7);
    const thisMonthDrinks = drinks.filter(
      (d) => d.drankAt.slice(0, 7) === nowMonth
    );
    const thisMonthSpend = thisMonthDrinks.reduce(
      (acc, d) => acc + (d.price || 0),
      0
    );

    const mustAgain = drinks.filter((d) => d.ratingStamp === "must_again");

    const storeMap = new Map<
      string,
      {
        storeName: string;
        cityArea?: string;
        count: number;
        totalSpend: number;
        lastDrink: DrinkEntry;
      }
    >();
    for (const d of drinks) {
      if (d.source === "cafe" && d.storeName) {
        const prev = storeMap.get(d.storeName);
        if (!prev) {
          storeMap.set(d.storeName, {
            storeName: d.storeName,
            cityArea: d.cityArea,
            count: 1,
            totalSpend: d.price || 0,
            lastDrink: d,
          });
        } else {
          prev.count += 1;
          prev.totalSpend += d.price || 0;
          if (!prev.cityArea && d.cityArea) prev.cityArea = d.cityArea;
        }
      }
    }
    const stores = Array.from(storeMap.values()).sort(
      (a, b) => b.count - a.count
    );

    const catMap = new Map<string, number>();
    for (const d of drinks) {
      catMap.set(d.category, (catMap.get(d.category) || 0) + 1);
    }
    const categories = Array.from(catMap.entries())
      .map(([id, count]) => ({
        id,
        label: PRESET_CATEGORIES.find((c) => c.id === id)?.label || id,
        count,
      }))
      .sort((a, b) => b.count - a.count);

    return {
      total,
      homemade,
      cafe,
      totalSpend,
      thisMonthCount: thisMonthDrinks.length,
      thisMonthSpend,
      mustAgain,
      stores,
      categories,
    };
  }, [drinks]);

  const homemadePct =
    stats.total > 0 ? Math.round((stats.homemade / stats.total) * 100) : 50;
  const activeBeanCount = beans.filter((b) => b.status === "active").length;

  return (
    <div className="px-4 pt-3 pb-32 space-y-5">
      <section className="rounded-2xl border border-[#2b2119]/25 bg-[#faf1e2]/90 p-4">
        <div className="flex items-baseline justify-between mb-3">
          <div>
            <p className="font-typewriter text-[10px] tracking-[0.18em] text-[#8d7967] uppercase">
              COLLECTION RECEIPT
            </p>
            <h2 className="font-typewriter text-base font-bold text-[#2b2119]">
              饮品收集回顾
            </h2>
          </div>
          <span className="font-typewriter text-[11px] text-[#6e5c4d]">
            本月 +{stats.thisMonthCount} 杯
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center py-2 paper-rule border-b border-dashed border-[#4a392a]/25">
          <div>
            <p className="font-typewriter text-2xl font-bold text-[#2b2119]">
              {stats.total}
            </p>
            <p className="font-typewriter text-[10px] text-[#7c6a5a] mt-0.5">
              累计收集杯数
            </p>
          </div>
          <div>
            <p className="font-typewriter text-2xl font-bold text-[#b93829]">
              ¥{Math.round(stats.thisMonthSpend)}
            </p>
            <p className="font-typewriter text-[10px] text-[#7c6a5a] mt-0.5">
              本月已记花费
            </p>
          </div>
          <div>
            <p className="font-typewriter text-2xl font-bold text-[#4c6444]">
              {stats.mustAgain.length}
            </p>
            <p className="font-typewriter text-[10px] text-[#7c6a5a] mt-0.5">
              必再喝红榜
            </p>
          </div>
        </div>

        <div className="mt-3.5">
          <div className="flex items-center justify-between font-typewriter text-[11px] mb-1.5">
            <span className="text-[#4c6444] font-bold">
              自制 {stats.homemade} 杯 ({homemadePct}%)
            </span>
            <span className="text-[#8d5524] font-bold">
              店里 {stats.cafe} 杯 ({100 - homemadePct}%)
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[#8d5524]/25 overflow-hidden flex border border-[#2b2119]/15">
            <div
              className="h-full bg-[#4c6444] transition-all duration-500"
              style={{ width: `${homemadePct}%` }}
            />
          </div>
        </div>

        {stats.categories.length > 0 && (
          <div className="mt-3.5 pt-3 paper-rule space-y-1">
            {stats.categories.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between font-typewriter text-xs text-[#4a3a2d]"
              >
                <span>{c.label}</span>
                <span className="flex-1 mx-2 border-b border-dotted border-[#2b2119]/25" />
                <span className="font-bold">{c.count} 杯</span>
              </div>
            ))}
            <div className="flex items-center justify-between font-typewriter text-[11px] text-[#8c7866] pt-1">
              <span>累计记录总花费</span>
              <span>¥{stats.totalSpend.toFixed(0)}</span>
            </div>
          </div>
        )}
      </section>

      {stats.mustAgain.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-typewriter text-xs font-bold text-[#b93829] tracking-wider">
              ★ 必再喝红榜（{stats.mustAgain.length}）
            </h3>
          </div>
          <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {stats.mustAgain.map((drink) => (
              <button
                key={drink.id}
                type="button"
                onClick={() => onSelectDrink(drink)}
                className="shrink-0 w-28 rounded-xl border border-[#2b2119]/18 bg-[#faf1e2]/85 p-2.5 text-center hover:border-[#b93829]/60 transition-colors cursor-pointer"
              >
                <div className="w-16 h-16 mx-auto flex items-center justify-center">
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
                      className="w-14 h-14 rounded-md object-cover border border-[#2b2119]/15"
                    />
                  ) : (
                    <EmptyCupSketch temp={drink.temp} compact />
                  )}
                </div>
                <p className="mt-1 font-typewriter text-[11px] font-bold text-[#2b2119] line-clamp-1">
                  {drink.name}
                </p>
                <p className="font-typewriter text-[9px] text-[#8a7664] line-clamp-1">
                  {drink.source === "cafe"
                    ? drink.storeName || "店里"
                    : "自制"}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      <section>
        <button
          type="button"
          onClick={onOpenBeanLibrary}
          className="w-full rounded-xl border border-[#4c6444]/30 bg-[#faf1e2]/90 p-3.5 flex items-center justify-between text-left hover:border-[#4c6444] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#4c6444]/12 text-[#4c6444] flex items-center justify-center">
              <Bean className="w-4 h-4" />
            </div>
            <div>
              <p className="font-typewriter text-xs font-bold text-[#2b2119]">
                我的自制豆单
              </p>
              <p className="text-[11px] text-[#7c6a5a]">
                在喝 {activeBeanCount} 款 · 累计 {beans.length} 款豆子，自制打卡一键复用
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#7c6a5a]" />
        </button>
      </section>

      <section>
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-typewriter text-xs font-bold text-[#2b2119] inline-flex items-center gap-1.5">
            <Store className="w-3.5 h-3.5 text-[#8d5524]" />
            去过的店（{stats.stores.length}）
          </h3>
          <span className="font-typewriter text-[10px] text-[#8c7866]">
            点店名看历史饮品
          </span>
        </div>

        {stats.stores.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#2b2119]/20 p-4 text-center font-typewriter text-xs text-[#9c8876]">
            记录「店里」饮品并填上店名，这里会自动汇总你去过的每家店
          </p>
        ) : (
          <div className="space-y-2">
            {stats.stores.map((store) => (
              <div
                key={store.storeName}
                className="rounded-xl border border-[#2b2119]/18 bg-[#faf1e2]/85 p-3 flex items-center justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={() => onFilterByStore(store.storeName)}
                  className="min-w-0 flex-1 text-left cursor-pointer group"
                >
                  <p className="font-typewriter text-xs font-bold text-[#2b2119] group-hover:text-[#b93829] truncate">
                    {store.storeName}
                  </p>
                  <p className="text-[11px] text-[#7c6a5a] mt-0.5 truncate">
                    喝过 {store.count} 杯
                    {store.cityArea ? ` · ${store.cityArea}` : ""} · 最近：
                    {store.lastDrink.name}
                  </p>
                </button>
                <a
                  href={buildStoreMapUrl(store.storeName, store.cityArea)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[#3b5875]/35 px-2.5 py-1 text-[10px] font-typewriter text-[#3b5875] hover:bg-[#3b5875] hover:text-white transition-colors"
                >
                  <MapPin className="w-3 h-3" />
                  地图
                </a>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
