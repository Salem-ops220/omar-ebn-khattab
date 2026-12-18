import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import LessonWorkspace from '@/components/lessons/LessonWorkspace';
import type { Lesson } from '@/types';

const lesson: Lesson = {
  id:'sample', slug:'sample', titleAr:'درس تجريبي', category:'السيرة', categorySlug:'seerah',
  module:'السيرة', difficulty:'مبتدئ', description:'وصف الدرس', durationMinutes:4, objectives:[],
  keywords:[], reviewStatus:'draft', published:false, sources:[{title:'مصدر الدرس'}], quiz:[]
};

function openReader() {
  render(<LessonWorkspace lesson={lesson} previousLesson={null} nextLesson={null}>
    <h2>المقدمة</h2><h3 id="chapter">الفصل الأول</h3>
  </LessonWorkspace>);
}

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', vi.fn());
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

it('links the outline to actual headings and keeps author ids', () => {
  openReader();
  expect(screen.getByRole('link',{name:'المقدمة'}).getAttribute('href')).toBe('#reading-section-0');
  expect(screen.getByRole('link',{name:'الفصل الأول'}).getAttribute('href')).toBe('#chapter');
  expect(screen.getByText('مصدر الدرس')).toBeTruthy();
});

it('enlarges text and returns from focus mode with Escape', () => {
  openReader();
  fireEvent.click(screen.getByLabelText('تكبير الخط'));
  expect(screen.getByRole('article').style.fontSize).toBe('21px');
  fireEvent.click(screen.getByText('قراءة مركّزة'));
  expect(screen.getByText('العودة إلى الدرس')).toBeTruthy();
  fireEvent.keyDown(window,{key:'Escape'});
  expect(screen.getByText('قراءة مركّزة')).toBeTruthy();
});

it('opens the summary shortcut and lets students return to the lesson', () => {
  window.history.replaceState(null, '', '/#summary');
  openReader();
  expect(screen.getByTestId('panel-summary')).toBeTruthy();
  fireEvent.click(screen.getByTestId('tab-lesson'));
  expect(screen.getByTestId('panel-lesson')).toBeTruthy();
  expect(window.location.hash).toBe('');
});

it('offers reading mode from the summary and via a direct link', () => {
  window.history.replaceState(null, '', '/#summary');
  openReader();
  fireEvent.click(screen.getByText('قراءة مركّزة'));
  expect(window.location.hash).toBe('#read');
  expect(screen.getByRole('article')).toBeTruthy();
  cleanup();
  openReader();
  expect(screen.getByText('العودة إلى الدرس')).toBeTruthy();
  fireEvent.click(screen.getByText('العودة إلى الدرس'));
  expect(window.location.hash).toBe('');
});
