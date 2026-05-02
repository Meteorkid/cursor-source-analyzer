import { useState, useEffect } from 'react';
import { Title, Text, Grid, Card, Badge, Group, Stack, Loader, Center, ThemeIcon, Collapse, Button } from '@mantine/core';
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react';
import ErrorState from '../components/ErrorState';

interface Module {
  id: string;
  name: string;
  description: string;
  category: string;
  technology?: string;
  features: string[];
  source: string;
  confidence: string;
  details: string[];
}

interface ModulesData {
  modules: Module[];
}

export default function ModulesPage() {
  const [data, setData] = useState<ModulesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const fetchData = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch('/api/modules');
      const json = await res.json();
      setData(json);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  if (loading) return <Center h={400}><Loader /></Center>;
  if (error || !data) return <ErrorState onRetry={fetchData} />;

  const categories = [...new Set(data.modules.map((m) => m.category))];

  return (
    <Stack gap="xl">
      <div>
        <Title order={2}>核心模块</Title>
        <Text c="dimmed" size="sm" mt={4}>Cursor 的 8 大核心功能模块详解</Text>
      </div>

      {categories.map((cat) => (
        <div key={cat}>
          <Title order={4} mb="md">{cat}</Title>
          <Grid>
            {data.modules.filter((m) => m.category === cat).map((mod) => (
              <Grid.Col key={mod.id} span={{ base: 12, md: 6 }}>
                <Card withBorder p="md" h="100%">
                  <Group justify="space-between" mb="xs">
                    <Text fw={600}>{mod.name}</Text>
                    <Group gap={4}>
                      <Badge size="xs" variant="light" color={mod.confidence === 'confirmed' ? 'green' : mod.confidence === 'inferred' ? 'yellow' : 'red'}>
                        {mod.confidence}
                      </Badge>
                      <Badge size="xs" variant="outline">{mod.source}</Badge>
                    </Group>
                  </Group>
                  <Text size="sm" c="dimmed" mb="sm">{mod.description}</Text>

                  <Group gap={6} mb="sm">
                    {mod.features.map((f, i) => (
                      <Badge key={i} size="xs" variant="dot">{f}</Badge>
                    ))}
                  </Group>

                  <Button
                    variant="subtle"
                    size="compact-xs"
                    rightSection={expanded[mod.id] ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
                    onClick={() => setExpanded((prev) => ({ ...prev, [mod.id]: !prev[mod.id] }))}
                  >
                    {expanded[mod.id] ? '收起' : '展开详情'}
                  </Button>

                  <Collapse in={!!expanded[mod.id]}>
                    <Stack gap={4} mt="sm">
                      {mod.technology && (
                        <Group gap="xs" mb={4}>
                          <Text size="xs" fw={500} c="dimmed">技术实现:</Text>
                          <Badge size="xs" variant="light">{mod.technology}</Badge>
                        </Group>
                      )}
                      {mod.details.map((d, i) => (
                        <Text key={i} size="xs">- {d}</Text>
                      ))}
                    </Stack>
                  </Collapse>
                </Card>
              </Grid.Col>
            ))}
          </Grid>
        </div>
      ))}
    </Stack>
  );
}
