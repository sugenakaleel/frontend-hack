import React from 'react';
import type {SectionHeaderProps} from './SectionHeader';
export type {SectionHeaderProps} from './SectionHeader';
export function SectionHeader({title,actionLabel,onActionPress}:SectionHeaderProps){return <div className="desk-section"><h2>{title}</h2>{actionLabel&&onActionPress&&<button type="button" onClick={onActionPress}>{actionLabel}</button>}</div>;}
