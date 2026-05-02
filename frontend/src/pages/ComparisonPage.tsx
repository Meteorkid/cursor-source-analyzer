import { useState, useEffect } from 'react';
import { Title, Text, Stack, Card, Badge, Group, Loader, Center, Grid, Table, Tabs } from '@mantine/core';
import ErrorState from '../components/ErrorState';

interface ComparisonEntry {
  tool: string;
  value: string;
}

interface Dimension {
  id: string;
  name: string;
  description: string;
  source?: string;
  confidence?: string;
  comparison: ComparisonEntry[];
}

interface Tool {
  id: string;
  name: string;
  company: string;
  type: string;
  base?: string;
  source?: string;
  confidence?: string;
}

interface Summary {
  cursorStrengths: string[];
  cursorWeaknesses: string[];
  claudeCodeStrengths: string[];
  claudeCodeWeaknesses: string[];
}

interface ComparisonData {
  title?: string;
  description?: string;
  tools: Tool[];
  dimensions: Dimension[];
  summary: Summary;
}

export default function ComparisonPage() {
  const [data, setData] = useState<ComparisonData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch('/api/comparison');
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

  const toolIdMap: Record<string, string> = {};
  data.tools.forEach((t) => { toolIdMap[t.id] = t.name; });

  return (
    <Stack gap="xl">
      <div>
        <Title order={2}>{data.title || '对比分析'}</Title>
        {data.description && <Text c="dimmed" size="sm" mt={4}>{data.description}</Text>}
      </div>

      <Group gap="xs">
        {data.tools.map((tool) => (
          <Badge key={tool.id} variant="light">
            {tool.name} ({tool.company})
          </Badge>
        ))}
      </Group>

      <Tabs defaultValue={data.dimensions[0]?.id}>
        <Tabs.List>
          {data.dimensions.map((dim) => (
            <Tabs.Tab key={dim.id} value={dim.id}>{dim.name}</Tabs.Tab>
          ))}
        </Tabs.List>

        {data.dimensions.map((dim) => (
          <Tabs.Panel key={dim.id} value={dim.id} pt="md">
            <Text size="sm" c="dimmed" mb="md">{dim.description}</Text>
            <Table striped highlightOnHover withTableBorder>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>工具</Table.Th>
                  <Table.Th>表现</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {dim.comparison.map((entry, i) => (
                  <Table.Tr key={i}>
                    <Table.Td><Text fw={500} size="sm">{toolIdMap[entry.tool] || entry.tool}</Text></Table.Td>
                    <Table.Td><Text size="sm">{entry.value}</Text></Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
            {dim.confidence && (
              <Group gap="xs" mt="sm">
                <Badge size="xs" color={dim.confidence === 'confirmed' ? 'green' : 'yellow'}>{dim.confidence}</Badge>
                {dim.source && <Badge size="xs" variant="outline">{dim.source}</Badge>}
              </Group>
            )}
          </Tabs.Panel>
        ))}
      </Tabs>

      <div>
        <Title order={4} mb="md">总结评价</Title>
        <Grid>
          <Grid.Col span={{ base: 12, md: 6 }}>
            <Card withBorder p="md" h="100%">
              <Text fw={600} mb="sm">Cursor</Text>
              <Text size="xs" fw={500} c="green" mb={4}>优势</Text>
              <Stack gap={2} mb="sm">
                {data.summary.cursorStrengths.map((s, j) => (
                  <Text key={j} size="xs">+ {s}</Text>
                ))}
              </Stack>
              <Text size="xs" fw={500} c="red" mb={4}>劣势</Text>
              <Stack gap={2}>
                {data.summary.cursorWeaknesses.map((w, j) => (
                  <Text key={j} size="xs">- {w}</Text>
                ))}
              </Stack>
            </Card>
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 6 }}>
            <Card withBorder p="md" h="100%">
              <Text fw={600} mb="sm">Claude Code</Text>
              <Text size="xs" fw={500} c="green" mb={4}>优势</Text>
              <Stack gap={2} mb="sm">
                {data.summary.claudeCodeStrengths.map((s, j) => (
                  <Text key={j} size="xs">+ {s}</Text>
                ))}
              </Stack>
              <Text size="xs" fw={500} c="red" mb={4}>劣势</Text>
              <Stack gap={2}>
                {data.summary.claudeCodeWeaknesses.map((w, j) => (
                  <Text key={j} size="xs">- {w}</Text>
                ))}
              </Stack>
            </Card>
          </Grid.Col>
        </Grid>
      </div>
    </Stack>
  );
}
