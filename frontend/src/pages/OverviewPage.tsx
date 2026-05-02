import { useState, useEffect } from 'react';
import { Title, Text, Grid, Card, Badge, Group, Stack, Loader, Center, SimpleGrid, List, ThemeIcon, Table } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import ErrorState from '../components/ErrorState';

interface Metric {
  name: string;
  value: string;
  description: string;
  source?: string;
  confidence?: string;
}

interface CoreFeature {
  name: string;
  description: string;
  status: string;
  source?: string;
  confidence?: string;
}

interface Differentiator {
  aspect: string;
  cursor: string;
  claudeCode: string;
  source?: string;
  confidence?: string;
}

interface OverviewData {
  title: string;
  subtitle?: string;
  description: string;
  version: string;
  company: string;
  website?: string;
  source?: string;
  confidence?: string;
  metrics: Metric[];
  coreFeatures: CoreFeature[];
  differentiators: Differentiator[];
}

export default function OverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch('/api/overview');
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
        <Title order={2}>{data.title}</Title>
        {data.subtitle && <Text c="dimmed" size="lg" mt={4}>{data.subtitle}</Text>}
        <Text c="dimmed" mt="xs">{data.description}</Text>
        <Group mt="md" gap="xs">
          <Badge variant="light">{data.version}</Badge>
          <Badge variant="outline">{data.company}</Badge>
          {data.website && (
            <Badge color="blue" component="a" href={data.website} target="_blank" rel="noopener noreferrer">
              官网
            </Badge>
          )}
        </Group>
      </div>

      <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }}>
        {data.metrics.map((m, i) => (
          <Card key={i} withBorder p="md">
            <Text size="xs" c="dimmed" tt="uppercase">{m.name}</Text>
            <Title order={3} mt={4}>{m.value}</Title>
            <Text size="xs" c="dimmed" mt={4}>{m.description}</Text>
          </Card>
        ))}
      </SimpleGrid>

      <Grid>
        <Grid.Col span={{ base: 12, md: 7 }}>
          <Title order={4} mb="md">核心特性</Title>
          <Stack gap="sm">
            {data.coreFeatures.map((f, i) => (
              <Card key={i} withBorder p="sm">
                <Group justify="space-between">
                  <Group>
                    <ThemeIcon variant="light" size="sm">
                      <IconCheck size={14} />
                    </ThemeIcon>
                    <div>
                      <Text fw={500} size="sm">{f.name}</Text>
                      <Text size="xs" c="dimmed">{f.description}</Text>
                    </div>
                  </Group>
                  <Group gap={4}>
                    <Badge size="xs" color={f.status === 'stable' ? 'green' : 'yellow'}>{f.status}</Badge>
                    {f.confidence && (
                      <Badge size="xs" variant="outline" color={f.confidence === 'confirmed' ? 'green' : 'gray'}>
                        {f.confidence}
                      </Badge>
                    )}
                  </Group>
                </Group>
              </Card>
            ))}
          </Stack>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 5 }}>
          <Title order={4} mb="md">差异化对比</Title>
          <Table striped withTableBorder withColumnBorders>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>维度</Table.Th>
                <Table.Th>Cursor</Table.Th>
                <Table.Th>Claude Code</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.differentiators.map((d, i) => (
                <Table.Tr key={i}>
                  <Table.Td><Text fw={500} size="sm">{d.aspect}</Text></Table.Td>
                  <Table.Td><Text size="sm">{d.cursor}</Text></Table.Td>
                  <Table.Td><Text size="sm">{d.claudeCode}</Text></Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}
