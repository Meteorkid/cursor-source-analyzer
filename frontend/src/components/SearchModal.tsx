import { useState, useEffect } from 'react';
import { Modal, TextInput, Stack, Text, Group, Loader, Badge, ScrollArea, Box } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';

interface SearchResult {
  title: string;
  content: string;
  source: string;
  path: string;
  score: number;
}

interface SearchModalProps {
  opened: boolean;
  onClose: () => void;
}

export default function SearchModal({ opened, onClose }: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
        const data = await res.json();
        setResults(data.results || []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSelect = (result: SearchResult) => {
    navigate(result.path);
    onClose();
    setQuery('');
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title="全局搜索"
      size="lg"
      withinPortal
    >
      <TextInput
        placeholder="搜索架构、模块、流程..."
        leftSection={<IconSearch size={16} />}
        value={query}
        onChange={(e) => setQuery(e.currentTarget.value)}
        autoFocus
        mb="md"
      />

      {loading && <Loader size="sm" />}

      <ScrollArea.Autosize mah={400}>
        <Stack gap="xs">
          {results.map((result, index) => (
            <Box
              key={index}
              p="sm"
              style={{
                cursor: 'pointer',
                borderRadius: 'var(--mantine-radius-sm)',
                border: '1px solid var(--mantine-color-dark-4)',
              }}
              onClick={() => handleSelect(result)}
            >
              <Group justify="space-between" mb={4}>
                <Text fw={500} size="sm">{result.title}</Text>
                <Group gap={4}>
                  <Badge size="xs" variant="light">{result.source}</Badge>
                  <Badge size="xs" color="blue">{result.score.toFixed(1)}</Badge>
                </Group>
              </Group>
              <Text size="xs" c="dimmed" lineClamp={2}>{result.content}</Text>
            </Box>
          ))}
          {query && !loading && results.length === 0 && (
            <Text c="dimmed" ta="center" py="md">无搜索结果</Text>
          )}
        </Stack>
      </ScrollArea.Autosize>
    </Modal>
  );
}
