"use client";

import { useState } from "react";
import { Bean, CheckCircle2, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { BeanItem, PROCESS_METHODS, ROAST_LEVELS } from "@/types/drink";

interface BeanLibraryModalProps {
  beans: BeanItem[];
  onClose: () => void;
  onAddBean: (bean: {
    name: string;
    roaster?: string;
    origin?: string;
    process?: string;
    roastLevel?: string;
    flavorNotes?: string;
  }) => void;
  onToggleBeanStatus: (beanId: string) => void;
  onDeleteBean: (beanId: string) => void;
}

export function BeanLibraryModal({
  beans,
  onClose,
  onAddBean,
  onToggleBeanStatus,
  onDeleteBean,
}: BeanLibraryModalProps) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [roaster, setRoaster] = useState("");
  const [process, setProcess] = useState("");
  const [roastLevel, setRoastLevel] = useState("");
  const [flavorNotes, setFlavorNotes] = useState("");

  const activeBeans = beans.filter((b) => b.status === "active");
  const finishedBeans = beans.filter((b) => b.status === "finished");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddBean({
      name: name.trim(),
      roaster: roaster.trim() || undefined,
      process: process || undefined,
      roastLevel: roastLevel || undefined,
      flavorNotes: flavorNotes.trim() || undefined,
    });
    setName("");
    setRoaster("");
    setProcess("");
    setRoastLevel("");
    setFlavorNotes("");
    setAdding(false);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-[#231912]/60 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="paper-sheet paper-menu-frame relative w-full sm:max-w-[430px] max-h-[88dvh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] px-5 pt-4 pb-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative z-10 flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Bean className="w-4 h-4 text-[#8d5524]" />
            <h2 className="font-typewriter text-base font-bold text-[#2b2119]">
              我的轻量豆单
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full bg-[#2b2119] px-3 py-1 text-[11px] font-typewriter text-[#f6ead6] cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              添新豆子
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full border border-[#2b2119]/20 text-[#544335] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {adding && (
          <form
            onSubmit={handleSubmit}
            className="relative z-10 mb-4 rounded-xl border border-[#4c6444]/30 bg-[#faf1e2] p-3.5 space-y-2.5"
          >
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="豆子名称（如：埃塞俄比亚 耶加雪菲）*"
              className="w-full rounded-md border border-[#2b2119]/25 bg-[#fdf8ee] px-2.5 py-1.5 text-xs focus:outline-none"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={roaster}
                onChange={(e) => setRoaster(e.target.value)}
                placeholder="烘焙商"
                className="rounded-md border border-[#2b2119]/20 bg-[#fdf8ee] px-2 py-1.5 text-xs focus:outline-none"
              />
              <select
                value={process}
                onChange={(e) => setProcess(e.target.value)}
                className="rounded-md border border-[#2b2119]/20 bg-[#fdf8ee] px-1.5 py-1.5 text-xs focus:outline-none"
              >
                <option value="">处理法</option>
                {PROCESS_METHODS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <select
                value={roastLevel}
                onChange={(e) => setRoastLevel(e.target.value)}
                className="rounded-md border border-[#2b2119]/20 bg-[#fdf8ee] px-1.5 py-1.5 text-xs focus:outline-none"
              >
                <option value="">烘焙度</option>
                {ROAST_LEVELS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              value={flavorNotes}
              onChange={(e) => setFlavorNotes(e.target.value)}
              placeholder="风味描述（如：白桃、茉莉花、红茶尾韵）"
              className="w-full rounded-md border border-[#2b2119]/20 bg-[#fdf8ee] px-2.5 py-1.5 text-xs focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAdding(false)}
                className="text-xs font-typewriter text-[#7e6a59] px-2 py-1 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-full bg-[#4c6444] px-3.5 py-1 text-xs font-typewriter text-white cursor-pointer"
              >
                加入豆单
              </button>
            </div>
          </form>
        )}

        <div className="relative z-10 space-y-4">
          <div>
            <p className="font-typewriter text-[11px] font-bold text-[#4c6444] mb-2">
              在喝（{activeBeans.length}）
            </p>
            {activeBeans.length === 0 ? (
              <p className="text-xs text-[#9c8876] py-2">
                还没有正在喝的豆子，点右上角添一包吧～
              </p>
            ) : (
              <div className="space-y-2">
                {activeBeans.map((bean) => (
                  <div
                    key={bean.id}
                    className="rounded-lg border border-[#2b2119]/18 bg-[#faf1e2]/90 p-3 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-typewriter text-xs font-bold text-[#2b2119]">
                        {bean.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#7c6a5a]">
                        {[bean.roaster, bean.process, bean.roastLevel]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      {bean.flavorNotes && (
                        <p className="mt-1 text-[11px] italic text-[#5e4c3e]">
                          {bean.flavorNotes}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleBeanStatus(bean.id)}
                        title="标记已喝完"
                        className="inline-flex items-center gap-0.5 rounded border border-[#2b2119]/20 px-2 py-1 text-[10px] font-typewriter text-[#5e4c3e] hover:bg-[#2b2119] hover:text-[#f6ead6] cursor-pointer"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        喝完
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBean(bean.id)}
                        className="p-1 text-[#9c8876] hover:text-[#b93829] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {finishedBeans.length > 0 && (
            <div>
              <p className="font-typewriter text-[11px] font-bold text-[#8c7866] mb-2">
                已喝完（{finishedBeans.length}）
              </p>
              <div className="space-y-2 opacity-75">
                {finishedBeans.map((bean) => (
                  <div
                    key={bean.id}
                    className="rounded-lg border border-[#2b2119]/12 bg-[#efe0c8]/50 p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-typewriter text-xs text-[#5e4c3e] line-through">
                        {bean.name}
                      </p>
                      {bean.flavorNotes && (
                        <p className="text-[10px] text-[#8c7866] truncate">
                          {bean.flavorNotes}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleBeanStatus(bean.id)}
                        title="重新开一包"
                        className="p-1 text-[#6e5c4d] hover:text-[#4c6444] cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBean(bean.id)}
                        className="p-1 text-[#9c8876] hover:text-[#b93829] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
