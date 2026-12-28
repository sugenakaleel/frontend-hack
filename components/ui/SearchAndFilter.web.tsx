import React from 'react';
import type {FilterChipProps,SearchBarProps} from './SearchAndFilter';
export type {FilterChipProps,SearchBarProps} from './SearchAndFilter';
export function SearchBar({value,onChangeText,placeholder,clearLabel}:SearchBarProps){return <label className="desk-search"><span aria-hidden="true">⌕</span><input type="search" aria-label={placeholder} placeholder={placeholder} value={value} onChange={e=>onChangeText(e.target.value)}/>{value&&clearLabel&&<button type="button" aria-label={clearLabel} onClick={()=>onChangeText('')}>×</button>}</label>;}
export function FilterChip({label,selected,onPress}:FilterChipProps){return <button type="button" className="desk-chip" aria-pressed={selected} onClick={onPress}>{label}</button>;}
