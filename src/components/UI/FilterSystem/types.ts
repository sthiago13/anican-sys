import React from "react";
import { type DatePartsValue } from "./DatePickerParts";
import { type NumberRangeValue } from "./NumberRangeFilter";

export type FilterType =
  | "select"
  | "date-parts"
  | "date-range"
  | "number-range"
  | "boolean";

export type DateRangeValue = [Date | null, Date | null];

export type FilterValue =
  | string
  | boolean
  | null
  | undefined
  | DatePartsValue
  | DateRangeValue
  | NumberRangeValue;

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterConfig {
  key: string;
  label: string;
  type: FilterType;
  icon?: React.ReactNode;
  options?: FilterOption[];
  placeholder?: string;
  defaultValue?: FilterValue;
}
