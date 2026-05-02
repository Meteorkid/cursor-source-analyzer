import { useState, useEffect } from 'react';
import { Title, Text, Stack, Card, Badge, Group, Loader, Center, Grid, Code, Tabs } from '@mantine/core';
import ErrorState from '../components/ErrorState';

interface RuleType {
  type: string;
  description: string;
  configExample: string;
  useCase: string;
}

interface MdcFormat {
  description: string;
  structure: string[];
  example: string;
}

interface ConfigSection {
  id: string;
  name: string;
  description: string;
  source?: string;
  confidence?: string;
  ruleTypes?: RuleType[];
  mdcFormat?: MdcFormat;
  serverTypes?: { type: string; description: string; example: string }[];
  permissionLevels?: { level: string; description: string; examples: string[] }[];
  configFiles?: { file: string; description: string; status: string }[];
  aiSettings?: { key: string; description: string }[];
  details?: string[];
}

interface ConfigData {
  title?: string;
  description?: string;
  sections: ConfigSection[];
}

export default function ConfigPage() {
  const [data, setData] = useState<ConfigData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch('/api/config');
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
        <Title order={2}>{data.title || '配置与扩展'}</Title>
        {data.description && <Text c="dimmed" size="sm" mt={4}>{data.description}</Text>}
      </div>

      <Tabs defaultValue={data.sections[0]?.id}>
        <Tabs.List>
          {data.sections.map((sec) => (
            <Tabs.Tab key={sec.id} value={sec.id}>{sec.name}</Tabs.Tab>
          ))}
        </Tabs.List>

        {data.sections.map((sec) => (
          <Tabs.Panel key={sec.id} value={sec.id} pt="md">
            <Group justify="space-between" mb="md">
              <Text size="sm" c="dimmed">{sec.description}</Text>
              <Group gap={4}>
                {sec.confidence && (
                  <Badge size="xs" color={sec.confidence === 'confirmed' ? 'green' : 'yellow'}>{sec.confidence}</Badge>
                )}
                {sec.source && <Badge size="xs" variant="outline">{sec.source}</Badge>}
              </Group>
            </Group>

            {/* Rules 系统 */}
            {sec.ruleTypes && (
              <Stack gap="md">
                {sec.ruleTypes.map((rule, i) => (
                  <Card key={i} withBorder p="md">
                    <Group justify="space-between" mb="xs">
                      <Text fw={600}>{rule.type}</Text>
                      <Badge size="xs" variant="light">{rule.useCase}</Badge>
                    </Group>
                    <Text size="sm" c="dimmed" mb="sm">{rule.description}</Text>
                    <Code block p="xs" style={{ whiteSpace: 'pre-wrap', fontSize: 11 }}>
                      {rule.configExample}
                    </Code>
                  </Card>
                ))}
                {sec.mdcFormat && (
                  <Card withBorder p="md">
                    <Text fw={600} mb="xs">{sec.mdcFormat.description}</Text>
                    <Stack gap={4} mb="sm">
                      {sec.mdcFormat.structure.map((s, i) => (
                        <Text key={i} size="xs">- {s}</Text>
                      ))}
                    </Stack>
                    <Code block p="xs" style={{ whiteSpace: 'pre-wrap', fontSize: 11 }}>
                      {sec.mdcFormat.example}
                    </Code>
                  </Card>
                )}
              </Stack>
            )}

            {/* MCP / CLI 等 */}
            {sec.serverTypes && (
              <Grid>
                {sec.serverTypes.map((item, i) => (
                  <Grid.Col key={i} span={{ base: 12, md: 6 }}>
                    <Card withBorder p="md" h="100%">
                      <Text fw={600} mb="xs">{item.type}</Text>
                      <Text size="sm" c="dimmed" mb="sm">{item.description}</Text>
                      <Code block p="xs" style={{ whiteSpace: 'pre-wrap', fontSize: 11 }}>
                        {item.example}
                      </Code>
                    </Card>
                  </Grid.Col>
                ))}
              </Grid>
            )}

            {sec.permissionLevels && (
              <Grid>
                {sec.permissionLevels.map((item, i) => (
                  <Grid.Col key={i} span={{ base: 12, md: 6 }}>
                    <Card withBorder p="md" h="100%">
                      <Text fw={600} mb="xs">{item.level}</Text>
                      <Text size="sm" c="dimmed" mb="sm">{item.description}</Text>
                      <Stack gap={2}>
                        {item.examples.map((ex, j) => (
                          <Text key={j} size="xs">- {ex}</Text>
                        ))}
                      </Stack>
                    </Card>
                  </Grid.Col>
                ))}
              </Grid>
            )}

            {sec.configFiles && (
              <Stack gap="sm">
                {sec.configFiles.map((item, i) => (
                  <Card key={i} withBorder p="sm">
                    <Group justify="space-between">
                      <div>
                        <Text fw={500} size="sm">{item.file}</Text>
                        <Text size="xs" c="dimmed">{item.description}</Text>
                      </div>
                      <Badge size="xs" variant="light">{item.status}</Badge>
                    </Group>
                  </Card>
                ))}
              </Stack>
            )}

            {sec.aiSettings && (
              <Stack gap="sm">
                {sec.aiSettings.map((item, i) => (
                  <Card key={i} withBorder p="sm">
                    <Text fw={500} size="sm">{item.key}</Text>
                    <Text size="xs" c="dimmed">{item.description}</Text>
                  </Card>
                ))}
              </Stack>
            )}

            {sec.details && (
              <Stack gap={4}>
                {sec.details.map((d, i) => (
                  <Text key={i} size="xs">- {d}</Text>
                ))}
              </Stack>
            )}
          </Tabs.Panel>
        ))}
      </Tabs>
    </Stack>
  );
}
