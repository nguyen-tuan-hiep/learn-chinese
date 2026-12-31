import { lazy, useEffect } from 'react'
import { MotionConfig } from 'framer-motion'
import { BrowserRouter, Route, Routes, useParams } from 'react-router-dom'
import { Layout } from './app/Layout'
import { ConfirmDialog } from './components/ui/Confirm'
import { HomePage } from './app/HomePage'
import { setPreferredVoice } from './lib/speech'
import { useSettings } from './store/settings'
import { StudyDataProvider } from './lib/useStudyData'

const CoursePage = lazy(() => import('./app/CoursePage').then((m) => ({ default: m.CoursePage })))
const LessonPage = lazy(() => import('./app/LessonPage').then((m) => ({ default: m.LessonPage })))
const ChatPage = lazy(() => import('./app/ChatPage').then((m) => ({ default: m.ChatPage })))
const ChatThreadPage = lazy(() => import('./app/ChatPage').then((m) => ({ default: m.ChatThreadPage })))
const PronunciationPage = lazy(() => import('./app/PronunciationPage').then((m) => ({ default: m.PronunciationPage })))
const ReviewPage = lazy(() => import('./app/ReviewPage').then((m) => ({ default: m.ReviewPage })))
const RadicalsPage = lazy(() => import('./app/RadicalsPage').then((m) => ({ default: m.RadicalsPage })))
const SearchPage = lazy(() => import('./app/SearchPage').then((m) => ({ default: m.SearchPage })))
const SavedPage = lazy(() => import('./app/SavedPage').then((m) => ({ default: m.SavedPage })))
const SavedWordsPage = lazy(() => import('./app/SavedPage').then((m) => ({ default: m.SavedWordsPage })))
const StatsPage = lazy(() => import('./app/StatsPage').then((m) => ({ default: m.StatsPage })))
const PracticePage = lazy(() => import('./app/PracticePage').then((m) => ({ default: m.PracticePage })))
const AchievementsPage = lazy(() => import('./app/AchievementsPage').then((m) => ({ default: m.AchievementsPage })))
const SettingsPage = lazy(() => import('./app/SettingsPage').then((m) => ({ default: m.SettingsPage })))
const ExplorePage = lazy(() => import('./app/ExplorePage').then((m) => ({ default: m.ExplorePage })))
const StartPage = lazy(() => import('./app/StartPage').then((m) => ({ default: m.StartPage })))

function useTheme() {
  const theme = useSettings((s) => s.theme)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && mq.matches))
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
}

function useVoice() {
  const voice = useSettings((s) => s.voice)
  useEffect(() => setPreferredVoice(voice), [voice])
}

// Re-mount per lesson so switching lessons starts with fresh state.
function LessonRoute() {
  const { id } = useParams()
  return <LessonPage key={id} />
}

export default function App() {
  useTheme()
  useVoice()
  return (
    <MotionConfig reducedMotion="user"><StudyDataProvider><BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="review" element={<ReviewPage />} />
          <Route path="lesson" element={<CoursePage />} />
          <Route path="lesson/:id" element={<LessonRoute />} />
          <Route path="chat" element={<ChatPage />} />
          <Route path="chat/:id" element={<ChatThreadPage />} />
          <Route path="pronunciation" element={<PronunciationPage />} />
          <Route path="radicals" element={<RadicalsPage />} />
          <Route path="search" element={<SearchPage />} />
          <Route path="saved" element={<SavedPage />} />
          <Route path="saved/:list" element={<SavedWordsPage />} />
          <Route path="stats" element={<StatsPage />} />
          <Route path="explore" element={<ExplorePage />} />
          <Route path="practice" element={<PracticePage />} />
          <Route path="achievements" element={<AchievementsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="settings/:page" element={<SettingsPage />} />
          <Route path="start" element={<StartPage />} />
        </Route>
      </Routes>
      <ConfirmDialog />
    </BrowserRouter></StudyDataProvider></MotionConfig>
  )
}
