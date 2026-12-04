import type { ComponentType, SVGProps } from 'react';
import {
  IconBook,
  IconCalendar,
  IconContent,
  IconErrorNotebook,
  IconHome,
  IconQuestions,
  IconReviews,
  IconSettings,
} from '../../components/ui/Icons';

export interface NavItem {
  path: string;
  label: string;
  shortLabel?: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  { path: '/', label: 'Início', icon: IconHome },
  { path: '/conteudo', label: 'Conteúdo', icon: IconContent },
  {
    path: '/planejamento',
    label: 'Planejamento',
    shortLabel: 'Plano',
    icon: IconCalendar,
  },
  { path: '/biblioteca', label: 'Biblioteca', icon: IconBook },
  { path: '/questoes', label: 'Questões', icon: IconQuestions },
  { path: '/revisoes', label: 'Revisões', icon: IconReviews },
  {
    path: '/caderno-de-erros',
    label: 'Caderno de erros',
    shortLabel: 'Erros',
    icon: IconErrorNotebook,
  },
];

export const SETTINGS_NAV_ITEM: NavItem = {
  path: '/ajustes',
  label: 'Ajustes',
  icon: IconSettings,
};

export const STUDY_SHEET_ITEMS: NavItem[] = [
  { path: '/conteudo', label: 'Conteúdo', icon: IconContent },
  { path: '/questoes', label: 'Questões', icon: IconQuestions },
  { path: '/revisoes', label: 'Revisões', icon: IconReviews },
  {
    path: '/caderno-de-erros',
    label: 'Caderno de erros',
    icon: IconErrorNotebook,
  },
];

export const MORE_SHEET_ITEMS: NavItem[] = [
  { path: '/planejamento', label: 'Planejamento', icon: IconCalendar },
  { path: '/biblioteca', label: 'Biblioteca', icon: IconBook },
  { path: '/questoes', label: 'Questões', icon: IconQuestions },
  {
    path: '/caderno-de-erros',
    label: 'Caderno de erros',
    icon: IconErrorNotebook,
  },
  SETTINGS_NAV_ITEM,
];
