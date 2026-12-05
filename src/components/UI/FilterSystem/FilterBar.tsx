import { useCallback, useEffect, useRef, useState } from "react";
import { ActionIcon, Group, Tooltip } from "@mantine/core";
import {
  IconChevronLeft,
  IconChevronRight,
  IconFilter,
  IconFilterOff,
} from "@tabler/icons-react";
import { type DateRangeValue, type FilterConfig, type FilterValue } from "./types";
import { FilterDropdown } from "../FilterDropdown";
import { DatePickerParts, type DatePartsValue } from "./DatePickerParts";
import { DatePickerRange } from "./DatePickerRange";
import { NumberRangeFilter, type NumberRangeValue } from "./NumberRangeFilter";
import { IconButton } from "../IconButton";

export interface FilterBarProps<T extends object = Record<string, FilterValue>> {
  configs: FilterConfig[];
  values: T;
  onChange: (values: T) => void;
  initialValues?: T;
  onReset?: () => void;
  showFilters?: boolean;
  onToggleShowFilters?: () => void;
  activeCount?: number;
}

export function FilterBar<T extends object = Record<string, FilterValue>>({
  configs,
  values,
  onChange,
  initialValues,
  onReset,
  showFilters,
  onToggleShowFilters,
  activeCount,
}: FilterBarProps<T>) {
  const [internalShowFilters, setInternalShowFilters] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const [scrollState, setScrollState] = useState({
    hasOverflow: false,
    canScrollLeft: false,
    canScrollRight: false,
  });

  const isExpanded =
    showFilters !== undefined ? showFilters : internalShowFilters;

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;

    const hasOverflow = el.scrollWidth > el.clientWidth + 2;
    const canScrollLeft = el.scrollLeft > 2;
    const canScrollRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;

    setScrollState((prev) =>
      prev.hasOverflow === hasOverflow &&
      prev.canScrollLeft === canScrollLeft &&
      prev.canScrollRight === canScrollRight
        ? prev
        : { hasOverflow, canScrollLeft, canScrollRight },
    );
  }, []);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(updateScrollState);
    const el = trackRef.current;

    let observer: ResizeObserver | undefined;
    if (el && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(updateScrollState);
      observer.observe(el);
    }

    window.addEventListener("resize", updateScrollState);
    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener("resize", updateScrollState);
    };
  }, [isExpanded, configs.length, updateScrollState]);

  const handleScroll = (direction: "left" | "right") => {
    const el = trackRef.current;
    if (!el) return;

    const step = Math.max(180, Math.round(el.clientWidth * 0.65));
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    el.scrollBy({
      left: direction === "left" ? -step : step,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  };

  const handleToggle = () => {
    if (onToggleShowFilters) {
      onToggleShowFilters();
    } else {
      setInternalShowFilters((prev) => !prev);
    }
  };

  const valuesRecord = values as Record<string, FilterValue>;
  const initialRecord = initialValues as Record<string, FilterValue> | undefined;

  const computedActiveCount = (): number => {
    if (activeCount !== undefined) return activeCount;
    if (!initialRecord) return 0;

    let count = 0;
    Object.keys(initialRecord).forEach((key) => {
      const val = valuesRecord[key];
      const init = initialRecord[key];

      if (val === undefined) return;

      if (Array.isArray(val) && Array.isArray(init)) {
        if (val.some((item, idx) => item !== init[idx])) count++;
      } else if (
        typeof val === "object" &&
        val !== null &&
        !(val instanceof Date) &&
        typeof init === "object" &&
        init !== null &&
        !(init instanceof Date)
      ) {
        const valObj = val as unknown as Record<string, unknown>;
        const initObj = init as unknown as Record<string, unknown>;
        if (Object.keys(valObj).some((k) => valObj[k] !== initObj[k])) count++;
      } else if (val !== init) {
        count++;
      }
    });

    return count;
  };

  const currentActiveCount = computedActiveCount();

  const handleReset = () => {
    if (onReset) {
      onReset();
    } else if (initialValues) {
      onChange(initialValues);
    }
  };

  const handleFilterChange = (key: string, value: FilterValue) => {
    onChange({
      ...values,
      [key]: value,
    });
  };

  return (
    <Group
      gap="xs"
      wrap="nowrap"
      align="center"
      justify="flex-end"
      style={{ flex: "1 1 auto", minWidth: 0 }}
    >
      <div
        className="anican-filterbar-drawer"
        data-expanded={isExpanded}
        aria-hidden={!isExpanded}
        onTransitionEnd={updateScrollState}
      >
        {scrollState.hasOverflow && (
          <ActionIcon
            variant="light"
            color="gray"
            radius="xl"
            size="md"
            disabled={!scrollState.canScrollLeft}
            onClick={() => handleScroll("left")}
            aria-label="Desplazar filtros a la izquierda"
            style={{ flexShrink: 0 }}
          >
            <IconChevronLeft size={16} stroke={2} />
          </ActionIcon>
        )}

        <div
          ref={trackRef}
          className="anican-filterbar-track"
          onScroll={updateScrollState}
        >
          {configs.map((config) => {
            const value = valuesRecord[config.key];

            switch (config.type) {
              case "select":
                return (
                  <div key={config.key} className="anican-filterbar-item">
                    <FilterDropdown
                      label={config.label}
                      icon={config.icon}
                      options={config.options || []}
                      selectedValue={typeof value === "string" ? value : ""}
                      onSelect={(val) => handleFilterChange(config.key, val)}
                    />
                  </div>
                );

              case "date-parts":
                return (
                  <div key={config.key} className="anican-filterbar-item">
                    <DatePickerParts
                      label={config.label}
                      icon={config.icon}
                      value={value as DatePartsValue}
                      onChange={(val) => handleFilterChange(config.key, val)}
                    />
                  </div>
                );

              case "date-range":
                return (
                  <div key={config.key} className="anican-filterbar-item">
                    <DatePickerRange
                      label={config.label}
                      icon={config.icon}
                      value={value as DateRangeValue}
                      onChange={(val) => handleFilterChange(config.key, val)}
                      placeholder={config.placeholder}
                    />
                  </div>
                );

              case "number-range":
                return (
                  <div key={config.key} className="anican-filterbar-item">
                    <NumberRangeFilter
                      label={config.label}
                      icon={config.icon}
                      value={value as NumberRangeValue}
                      onChange={(val) => handleFilterChange(config.key, val)}
                    />
                  </div>
                );

              default:
                return null;
            }
          })}
        </div>

        {scrollState.hasOverflow && (
          <ActionIcon
            variant="light"
            color="gray"
            radius="xl"
            size="md"
            disabled={!scrollState.canScrollRight}
            onClick={() => handleScroll("right")}
            aria-label="Desplazar filtros a la derecha"
            style={{ flexShrink: 0 }}
          >
            <IconChevronRight size={16} stroke={2} />
          </ActionIcon>
        )}
      </div>

      {currentActiveCount > 0 && (
        <Tooltip label="Reiniciar filtros">
          <IconButton
            variant="outline"
            color="gray"
            radius="xl"
            icon={<IconFilterOff size={18} stroke={2} />}
            size="xl"
            aria-label="Reiniciar filtros"
            style={{ flexShrink: 0 }}
            onClick={handleReset}
          />
        </Tooltip>
      )}

      <Tooltip label={isExpanded ? "Ocultar filtros" : "Mostrar filtros"}>
        <IconButton
          variant={isExpanded ? "filled" : "outline"}
          color="orange"
          radius="xl"
          icon={<IconFilter size={18} stroke={2} />}
          size="xl"
          aria-label={isExpanded ? "Ocultar filtros" : "Mostrar filtros"}
          aria-expanded={isExpanded}
          style={{ flexShrink: 0 }}
          onClick={handleToggle}
        >
          {!isExpanded && currentActiveCount > 0 && (
            <span style={{ marginLeft: 6, fontWeight: 700 }}>
              ({currentActiveCount})
            </span>
          )}
        </IconButton>
      </Tooltip>
    </Group>
  );
}
