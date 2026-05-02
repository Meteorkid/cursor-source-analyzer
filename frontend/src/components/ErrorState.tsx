import { Stack, Text, Button, Center } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';

interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
}

export default function ErrorState({ message = '数据加载失败', onRetry }: ErrorStateProps) {
  return (
    <Center h={300}>
      <Stack align="center" gap="md">
        <IconAlertTriangle size={48} stroke={1.5} color="var(--mantine-color-red-5)" />
        <Text c="dimmed">{message}</Text>
        {onRetry && (
          <Button variant="light" onClick={onRetry}>
            重试
          </Button>
        )}
      </Stack>
    </Center>
  );
}
