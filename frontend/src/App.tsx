import { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import {
  AppShell,
  NavLink,
  Group,
  Text,
  Title,
  ActionIcon,
  useMantineColorScheme,
  Kbd,
  Box,
} from '@mantine/core';
import {
  IconSun,
  IconMoon,
  IconSearch,
  IconLayoutDashboard,
  IconSchema,
  IconPuzzle,
  IconArrowsSplit,
  IconPrompt,
  IconDatabase,
  IconStack2,
  IconSettings,
  IconArrowsLeftRight,
} from '@tabler/icons-react';
import OverviewPage from './pages/OverviewPage';
import ArchitecturePage from './pages/ArchitecturePage';
import ModulesPage from './pages/ModulesPage';
import FlowsPage from './pages/FlowsPage';
import PromptsPage from './pages/PromptsPage';
import IndexingPage from './pages/IndexingPage';
import ContextPage from './pages/ContextPage';
import ConfigPage from './pages/ConfigPage';
import ComparisonPage from './pages/ComparisonPage';
import SearchModal from './components/SearchModal';

const navItems = [
  { label: '概览', path: '/', icon: IconLayoutDashboard },
  { label: '架构总览', path: '/architecture', icon: IconSchema },
  { label: '核心模块', path: '/modules', icon: IconPuzzle },
  { label: '关键流程', path: '/flows', icon: IconArrowsSplit },
  { label: '提示词分析', path: '/prompts', icon: IconPrompt },
  { label: '代码库索引', path: '/indexing', icon: IconDatabase },
  { label: '上下文管理', path: '/context', icon: IconStack2 },
  { label: '配置与扩展', path: '/config', icon: IconSettings },
  { label: '对比分析', path: '/comparison', icon: IconArrowsLeftRight },
];

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const { colorScheme, toggleColorScheme } = useMantineColorScheme();
  const [searchOpened, setSearchOpened] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpened((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <>
      <AppShell
        navbar={{ width: 260, breakpoint: 'sm' }}
        padding="md"
      >
        <AppShell.Navbar p="md">
          <Group mb="md" justify="space-between">
            <Group>
              <Title order={4}>Cursor Analyzer</Title>
            </Group>
            <ActionIcon
              variant="subtle"
              onClick={() => toggleColorScheme()}
              title="切换主题"
            >
              {colorScheme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
            </ActionIcon>
          </Group>

          <Box
            mb="sm"
            p="xs"
            style={{
              border: '1px solid var(--mantine-color-dark-4)',
              borderRadius: 'var(--mantine-radius-sm)',
              cursor: 'pointer',
            }}
            onClick={() => setSearchOpened(true)}
          >
            <Group justify="space-between">
              <Group gap="xs">
                <IconSearch size={14} />
                <Text size="sm" c="dimmed">搜索...</Text>
              </Group>
              <Group gap={4}>
                <Kbd size="xs">⌘</Kbd>
                <Kbd size="xs">K</Kbd>
              </Group>
            </Group>
          </Box>

          {navItems.map((item) => (
            <NavLink
              key={item.path}
              label={item.label}
              leftSection={<item.icon size={18} />}
              active={location.pathname === item.path}
              onClick={() => navigate(item.path)}
            />
          ))}
        </AppShell.Navbar>

        <AppShell.Main>
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/architecture" element={<ArchitecturePage />} />
            <Route path="/modules" element={<ModulesPage />} />
            <Route path="/flows" element={<FlowsPage />} />
            <Route path="/prompts" element={<PromptsPage />} />
            <Route path="/indexing" element={<IndexingPage />} />
            <Route path="/context" element={<ContextPage />} />
            <Route path="/config" element={<ConfigPage />} />
            <Route path="/comparison" element={<ComparisonPage />} />
          </Routes>
        </AppShell.Main>
      </AppShell>

      <SearchModal opened={searchOpened} onClose={() => setSearchOpened(false)} />
    </>
  );
}
