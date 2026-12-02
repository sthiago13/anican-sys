import { useState } from "react";
import { Group, Tooltip } from "@mantine/core";
import { IconFilter, IconFilterOff } from "@tabler/icons-react";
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

  const isExpanded =
    showFilters !== undefined ? showFilters : internalShowFilters;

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
    <Group gap="xs" wrap="nowrap" align="center">
      <div
        style={{
          display: "flex",
          alignItems: "center",
          maxWidth: isExpanded ? "1200px" : "0px",
          opacity: isExpanded ? 1 : 0,
          visibility: isExpanded ? "visible" : "hidden",
          overflow: isExpanded ? "visible" : "hidden",
          transition:
            "max-width 0.3s ease, opacity 0.25s ease, gap 0.3s ease, visibility 0.3s ease",
          whiteSpace: "nowrap",
          gap: isExpanded ? "8px" : "0px",
          pointerEvents: isExpanded ? "auto" : "none",
        }}
      >
        {configs.map((config) => {
          const value = valuesRecord[config.key];

          switch (config.type) {
            case "select":
              return (
                <FilterDropdown
                  key={config.key}
                  label={config.label}
                  icon={config.icon}
                  options={config.options || []}
                  selectedValue={typeof value === "string" ? value : ""}
                  onSelect={(val) => handleFilterChange(config.key, val)}
                />
              );

            case "date-parts":
              return (
                <DatePickerParts
                  key={config.key}
                  label={config.label}
                  icon={config.icon}
                  value={value as DatePartsValue}
                  onChange={(val) => handleFilterChange(config.key, val)}
                />
              );

            case "date-range":
              return (
                <DatePickerRange
                  key={config.key}
                  label={config.label}
                  icon={config.icon}
                  value={value as DateRangeValue}
                  onChange={(val) => handleFilterChange(config.key, val)}
                  placeholder={config.placeholder}
                />
              );

            case "number-range":
              return (
                <NumberRangeFilter
                  key={config.key}
                  label={config.label}
                  icon={config.icon}
                  value={value as NumberRangeValue}
                  onChange={(val) => handleFilterChange(config.key, val)}
                />
              );

            default:
              return null;
          }
        })}
      </div>

      {currentActiveCount > 0 && (
        <Tooltip label="Reiniciar filtros">
          <div>
            <IconButton
              variant="outline"
              color="gray"
              radius="xl"
              icon={<IconFilterOff size={18} stroke={2} />}
              size="xl"
              onClick={handleReset}
            />
          </div>
        </Tooltip>
      )}

      <IconButton
        variant={isExpanded ? "filled" : "outline"}
        color="var(--anican-naranja)"
        radius="xl"
        icon={<IconFilter size={18} stroke={2} />}
        size="xl"
        onClick={handleToggle}
      >
        {!isExpanded && currentActiveCount > 0 && (
          <span style={{ marginLeft: 6, fontWeight: 700 }}>
            ({currentActiveCount})
          </span>
        )}
      </IconButton>
    </Group>
  );
}
