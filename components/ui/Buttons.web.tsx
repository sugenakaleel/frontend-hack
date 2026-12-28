import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet } from 'react-native';
import type { IconButtonProps, MasariButtonProps } from './Buttons';
export type { IconButtonProps, MasariButtonProps } from './Buttons';

function Action({label,onPress,icon,loading,disabled,compact,destructive,accessibilityLabel,style,primary}:MasariButtonProps & {primary:boolean}) {
  return <button type="button" className={`desk-action ${primary?'solid':'line'} ${compact?'compact':''} ${destructive?'danger':''}`} style={StyleSheet.flatten(style) as React.CSSProperties} aria-label={accessibilityLabel??label} aria-busy={!!loading} disabled={disabled||loading} onClick={onPress}>
    {loading?<span aria-hidden="true" className="desk-spinner"/>:icon?<Ionicons aria-hidden name={icon} size={17} color="currentColor"/>:null}<span>{label}</span></button>;
}
export function PrimaryButton(props:MasariButtonProps){return <Action {...props} primary/>;}
export function SecondaryButton(props:MasariButtonProps){return <Action {...props} primary={false}/>;}
export function IconButton({accessibilityLabel,onPress,icon,disabled,badgeDot,size=20,iconColor,variant,style}:IconButtonProps){return <button type="button" className={`desk-icon ${variant??'surface'}`} aria-label={accessibilityLabel} title={accessibilityLabel} onClick={onPress} disabled={disabled} style={StyleSheet.flatten(style) as React.CSSProperties}><Ionicons aria-hidden name={icon} size={size} color={iconColor??'currentColor'}/>{badgeDot&&<i/>}</button>;}
