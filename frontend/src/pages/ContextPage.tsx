import { useState, useEffect } from 'react';
import { Title, Text, Stack, Card, Badge, Group, Loader, Center, Grid, Table } from '@mantine/core';
import ErrorState from '../components/ErrorState';

interface Allocation {
  category: string;
  priority: number;
  percentage: string;
  description: string;
}

interface ContextComponent {
  id: string;
  name: string;
  description: string;
  source?: string;
  confidence?: string;
  features?: string[];
  allocation?: Allocation[];
  details?: string[];
}

interface FlowStep {
  id: string;
  label: string;
  description: string;
}

interface FlowConnection {
  source: string;
  target: string;
}

interface ContextFlow {
  name: string;
  description: string;
  source?: string;
  confidence?: string;
  steps: FlowStep[];
  connections: FlowConnection[];
}

interface ContextData {
  title?: string;
  description?: string;
  components: ContextComponent[];
  flow: ContextFlow;
}

export default function ContextPage() {
  const [data, setData] = useState<ContextData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch('/api/context');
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

  return (
    <Stack gap="xl">
      <div>
        <Title order={2}>{data.title || '上下文管理'}</Title>
        {data.description && <Text c="dimmed" size="sm" mt={4}>{data.description}</Text>}
      </div>

      {/* 上下文组装流程 */}
      <div>
        <Title order={4} mb="md">{data.flow.name}</Title>
        <Text size="sm" c="dimmed" mb="md">{data.flow.description}</Text>
        <Group gap="xs" wrap="wrap">
          {data.flow.steps.map((step, i) => (
            <Group key={step.id} gap={4}>
              <Card withBorder p="xs">
                <Group gap="xs">
                  <Badge size="xs" variant="filled">{i + 1}</Badge>
                  <div>
                    <Text size="sm" fw={500}>{step.label}</Text>
                    <Text size="xs" c="dimmed">{step.description}</Text>
                  </div>
                </Group>
              </Card>
              {i < data.flow.steps.length - 1 && (
                <Text c="dimmed" size="lg">→</Text>
              )}
            </Group>
          ))}
        </Group>
      </div>

      {/* 组件详情 */}
      <div>
        <Title order={4} mb="md">核心组件</Title>
        <Grid>
          {data.components.map((comp) => (
            <Grid.Col key={comp.id} span={{ base: 12, md: 6 }}>
              <Card withBorder p="md" h="100%">
                <Group justify="space-between" mb="xs">
                  <Text fw={600}>{comp.name}</Text>
                  <Group gap={4}>
                    {comp.confidence && (
                      <Badge size="xs" color={comp.confidence === 'confirmed' ? 'green' : 'yellow'}>{comp.confidence}</Badge>
                    )}
                    {comp.source && <Badge size="xs" variant="outline">{comp.source}</Badge>}
                  </Group>
                </Group>
                <Text size="sm" c="dimmed" mb="sm">{comp.description}</Text>

                {comp.features && (
                  <Group gap={4} mb="sm">
                    {comp.features.map((f, i) => (
                      <Badge key={i} size="xs" variant="dot">{f}</Badge>
                    ))}
                  </Group>
                )}

                {comp.allocation && comp.allocation.length > 0 && (
                  <>
                    <Text size="xs" fw={500} mb={4}>Token 分配:</Text>
                    <Table mb="sm">
                      <Table.Thead>
                        <Table.Tr>
                          <Table.Th>类别</Table.Th>
                          <Table.Th>优先级</Table.Th>
                          <Table.Th>占比</Table.Th>
                          <Table.Th>说明</Table.Th>
                        </Table.Tr>
                      </Table.Thead>
                      <Table.Tbody>
                        {comp.allocation.map((a, i) => (
                          <Table.Tr key={i}>
                            <Table.Td><Text size="xs" fw={500}>{a.category}</Text></Table.Td>
                            <Table.Td><Badge size="xs">{a.priority}</Badge></Table.Td>
                            <Table.Td><Text size="xs">{a.percentage}</Text></Table.Td>
                            <Table.Td><Text size="xs" c="dimmed">{a.description}</Text></Table.Td>
                          </Table.Tr>
                        ))}
                      </Table.Tbody>
                    </Table>
                  </>
                )}

                {comp.details && (
                  <Stack gap={2}>
                    {comp.details.map((d, i) => (
                      <Text key={i} size="xs">- {d}</Text>
                    ))}
                  </Stack>
                )}
              </Card>
            </Grid.Col>
          ))}
        </Grid>
      </div>
    </Stack>
  );
}
