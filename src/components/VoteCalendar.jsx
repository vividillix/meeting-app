import { useEffect, useRef, useState } from "react";
import { heatLevel } from "../utils/heat";
import { buildCalendarMonths, formatMonthDay, formatWeekday, parseDateParts, WEEKDAYS } from "../utils/date";
import { applyDrag } from "../utils/quickPick";

// 폰: 이만큼 길게 누르면 드래그 시작. 그 전에 손가락이 움직이면 스크롤로 봄
const LONG_PRESS_MS = 300;
const MOVE_TOLERANCE_PX = 8;
// 빠르게 끌 때 건너뛰는 칸이 없도록 이 간격마다 지나간 자리를 확인
const SAMPLE_STEP_PX = 8;

function dateAt(x, y) {
  return document.elementFromPoint(x, y)?.closest?.("[data-date]")?.dataset.date ?? null;
}

/**
 * 드래그로 여러 날 고르기.
 * - PC(마우스): 누른 채로 다른 칸까지 끌면 시작
 * - 폰(터치): 0.3초 길게 누르면 시작 (진동), 그 뒤로는 화면이 스크롤되지 않고 칸이 칠해짐
 * 시작한 칸이 안 고른 날이면 지나간 날을 모두 추가, 고른 날이면 모두 해제.
 */
function useDragSelect({ enabled, dates, selected, onSelect }) {
  const rootRef = useRef(null);
  const dragRef = useRef(null);
  const pressRef = useRef(null);
  const suppressClickRef = useRef(false);
  const latestRef = useRef({ dates, selected, onSelect });
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    latestRef.current = { dates, selected, onSelect };
  });

  // reason: 드래그 중에는 손가락을 움직여도 화면이 스크롤되지 않게 막음 (passive가 아니어야 막힘)
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const blockScroll = (event) => {
      if (dragRef.current?.active) event.preventDefault();
    };
    root.addEventListener("touchmove", blockScroll, { passive: false });
    return () => root.removeEventListener("touchmove", blockScroll);
  }, []);

  const clearPress = () => {
    if (pressRef.current) clearTimeout(pressRef.current.timer);
    pressRef.current = null;
  };

  const emit = () => {
    const drag = dragRef.current;
    const { dates: allDates, onSelect: select } = latestRef.current;
    select(applyDrag(allDates, drag.base, drag.painted, drag.mode));
  };

  const activate = (date, x, y) => {
    const { selected: current } = latestRef.current;
    dragRef.current = {
      active: true,
      mode: current.includes(date) ? "remove" : "add",
      base: [...current],
      painted: new Set([date]),
      lastX: x,
      lastY: y,
    };
    setDragging(true);
    emit();
  };

  const paintAlong = (x, y) => {
    const drag = dragRef.current;
    const dx = x - drag.lastX;
    const dy = y - drag.lastY;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / SAMPLE_STEP_PX));
    let changed = false;
    for (let i = 1; i <= steps; i += 1) {
      const date = dateAt(drag.lastX + (dx * i) / steps, drag.lastY + (dy * i) / steps);
      if (date && !drag.painted.has(date)) {
        drag.painted.add(date);
        changed = true;
      }
    }
    drag.lastX = x;
    drag.lastY = y;
    if (changed) emit();
  };

  const finish = () => {
    clearPress();
    if (dragRef.current?.active) {
      // reason: 드래그를 끝낸 손가락·마우스를 뗄 때 생기는 클릭이 칸을 한 번 더 바꾸지 않게 함
      suppressClickRef.current = true;
      setDragging(false);
    }
    dragRef.current = null;
  };

  const onPointerDown = (event) => {
    suppressClickRef.current = false;
    if (!enabled) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const date = event.target.closest?.("[data-date]")?.dataset.date;
    if (!date) return;

    const { clientX: x, clientY: y } = event;
    if (event.pointerType === "mouse") {
      // 아직 시작 전: 다른 칸으로 넘어가는 순간 드래그로 바뀜 (그냥 클릭이면 평소처럼 한 칸)
      dragRef.current = { active: false, startDate: date };
      return;
    }

    clearPress();
    pressRef.current = {
      x,
      y,
      timer: setTimeout(() => {
        pressRef.current = null;
        navigator.vibrate?.(12);
        activate(date, x, y);
      }, LONG_PRESS_MS),
    };
  };

  const onPointerMove = (event) => {
    const { clientX: x, clientY: y } = event;

    if (pressRef.current) {
      const moved = Math.hypot(x - pressRef.current.x, y - pressRef.current.y);
      if (moved > MOVE_TOLERANCE_PX) clearPress();
      return;
    }

    const drag = dragRef.current;
    if (!drag) return;

    if (!drag.active) {
      const date = dateAt(x, y);
      if (!date || date === drag.startDate) return;
      // reason: 마우스가 달력 밖에서 떼어져도 드래그 끝을 받을 수 있게 붙잡아 둠
      rootRef.current?.setPointerCapture?.(event.pointerId);
      activate(drag.startDate, x, y);
    }
    paintAlong(x, y);
  };

  const onClickCapture = (event) => {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    event.stopPropagation();
    event.preventDefault();
  };

  const handlers = enabled
    ? {
        onPointerDown,
        onPointerMove,
        onPointerUp: finish,
        onPointerCancel: finish,
        onClickCapture,
        // reason: 길게 누를 때 뜨는 복사·공유 메뉴(안드로이드) 막기
        onContextMenu: (event) => event.preventDefault(),
      }
    : {};

  return { rootRef, dragging, handlers };
}


export default function VoteCalendar({
  dates,
  total,
  selected,
  focusDate,
  finalDate,
  countFor,
  onToggle,
  selectable = false,
  onSelect,
}) {
  const { rootRef, dragging, handlers } = useDragSelect({
    enabled: selectable && Boolean(onSelect),
    dates,
    selected,
    onSelect,
  });
  const months = buildCalendarMonths(dates);
  const inRange = new Set(dates);
  const showMonthTitle = months.length > 1;

  const rootClass = [
    "vote-cal",
    selectable ? "vote-cal--selectable" : "",
    dragging ? "vote-cal--dragging" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div ref={rootRef} className={rootClass} {...handlers}>
      {months.map((month) => (
        <div key={month.key} className="cal-month">
          {showMonthTitle && <div className="cal-month__title">{month.label}</div>}

          <div className="cal-grid" role="group" aria-label={month.label}>
            {WEEKDAYS.map((w, i) => (
              <div
                key={w}
                className={`cal-wd ${i === 0 ? "cal-wd--sun" : ""} ${i === 6 ? "cal-wd--sat" : ""}`}
              >
                {w}
              </div>
            ))}

            {month.weeks.flat().map((dateStr, i) => {
              if (!dateStr) {
                return <div key={`blank-${i}`} className="cal-cell cal-cell--blank" />;
              }

              const { day } = parseDateParts(dateStr);

              if (!inRange.has(dateStr)) {
                return (
                  <div key={dateStr} className="cal-cell cal-cell--out" aria-hidden="true">
                    {day}
                    <span className="cal-cell__count" />
                  </div>
                );
              }

              const count = countFor(dateStr);
              const mine = selected.includes(dateStr);
              const level = heatLevel(count, total);
              const className = [
                "cal-cell",
                level ? `cal-cell--heat-${level}` : "",
                mine ? "cal-cell--mine" : "",
                dateStr === focusDate ? "cal-cell--focus" : "",
                dateStr === finalDate ? "cal-cell--final" : "",
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <button
                  key={dateStr}
                  type="button"
                  data-date={dateStr}
                  className={className}
                  aria-pressed={mine}
                  aria-label={`${formatMonthDay(dateStr)} ${formatWeekday(dateStr)}, ${count}명 가능${mine ? ", 선택됨" : ""}${dateStr === finalDate ? ", 확정된 날" : ""}`}
                  onClick={() => onToggle(dateStr)}
                >
                  {day}
                  <span className="cal-cell__count">{count ? `${count}명` : ""}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <div className="legend">
        적음
        {[1, 2, 3, 4, 5].map((level) => (
          <span
            key={level}
            className="legend__swatch"
            style={{ background: `var(--heat-${level})` }}
          />
        ))}
        많음
        <span className="legend__mine" />
        내가 고른 날
      </div>
    </div>
  );
}
