import * as React from 'react';
import { HEALTH_SCORE_QUERY } from '@odf/core/components/odf-dashboard/queries';
import { ClassNamedArea } from '@odf/shared/charts';
import { TWENTY_FOUR_HOURS } from '@odf/shared/constants';
import {
  useCustomPrometheusPoll,
  usePrometheusBasePath,
} from '@odf/shared/hooks/custom-prometheus-poll';
import useRefWidth from '@odf/shared/hooks/ref-width';
import { useCustomTranslation } from '@odf/shared/useCustomTranslationHook';
import {
  AlertSeverity,
  PrometheusEndpoint,
} from '@openshift-console/dynamic-plugin-sdk';
import {
  Chart,
  ChartArea,
  ChartAxis,
  ChartGroup,
  ChartThemeColor,
  ChartVoronoiContainer,
} from '@patternfly/react-charts/victory';
import { useNavigate } from 'react-router';
import {
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Grid,
  GridItem,
  Button,
  ButtonVariant,
  EmptyState,
  EmptyStateVariant,
  EmptyStateBody,
  Title,
  Content,
  ContentVariants,
} from '@patternfly/react-core';
import { ArrowRightIcon, SpaceShuttleIcon } from '@patternfly/react-icons';
import {
  useHealthAlerts,
  useSilencedAlerts,
  filterOutSilencedAlerts,
} from '../../HealthOverview/hooks';
import './health-overview-card.scss';

type HealthDataPoint = {
  x: number;
  y: number;
  name: string;
};

export const HealthOverviewCard: React.FC = () => {
  const { t } = useCustomTranslation();
  const navigate = useNavigate();
  const [chartRef, chartWidth] = useRefWidth();
  const basePath = usePrometheusBasePath();

  // Fetch health score metric over time (range query for chart)
  const [healthScoreData, healthScoreError, healthScoreLoading] =
    useCustomPrometheusPoll({
      query: HEALTH_SCORE_QUERY,
      endpoint: PrometheusEndpoint.QUERY_RANGE,
      basePath,
      timespan: TWENTY_FOUR_HOURS,
    });

  // Fetch current health score (instant query for accurate current value)
  const [currentScoreData, currentScoreError, currentScoreLoading] =
    useCustomPrometheusPoll({
      query: HEALTH_SCORE_QUERY,
      endpoint: PrometheusEndpoint.QUERY,
      basePath,
    });

  // Fetch alerts for counting active issues by severity
  const [healthAlerts, healthAlertsLoaded, healthAlertsError] =
    useHealthAlerts();
  const { silences, silencedAlertsLoaded, silencedAlertsError } =
    useSilencedAlerts();

  // Filter out silenced alerts and count unique alert names by severity
  const { criticalCount, moderateCount, minorCount } = React.useMemo(() => {
    // Get active alerts (exclude silenced ones)
    const activeAlerts = filterOutSilencedAlerts(healthAlerts, silences);

    // Count unique firing alerts by severity using Sets to deduplicate by alertname
    const result = activeAlerts.reduce(
      (acc, alert) => {
        // Only count firing alerts
        if (alert.state !== 'firing') {
          return acc;
        }

        // Add alertname to appropriate Set (automatically deduplicates)
        if (alert.severity === AlertSeverity.Critical) {
          acc.critical.add(alert.alertname);
        } else if (alert.severity === AlertSeverity.Warning) {
          acc.moderate.add(alert.alertname);
        } else if (alert.severity === AlertSeverity.Info) {
          acc.minor.add(alert.alertname);
        }

        return acc;
      },
      {
        critical: new Set<string>(),
        moderate: new Set<string>(),
        minor: new Set<string>(),
      }
    );

    return {
      criticalCount: result.critical.size,
      moderateCount: result.moderate.size,
      minorCount: result.minor.size,
    };
  }, [healthAlerts, silences]);

  // Process health score data for chart
  const chartData: HealthDataPoint[] = React.useMemo(() => {
    if (!healthScoreData?.data?.result?.[0]?.values) return [];

    return healthScoreData.data.result[0].values
      .map((value): HealthDataPoint | null => {
        const [timestamp, scoreValue] = value;
        const score = parseFloat(scoreValue);
        if (Number.isNaN(score)) {
          return null;
        }
        const date = new Date(timestamp * 1000);

        return {
          x: timestamp * 1000, // Use milliseconds for x-axis
          y: score,
          name: `${score.toFixed(1)}% at ${date.toLocaleTimeString()}`,
        };
      })
      .filter((item): item is HealthDataPoint => item !== null);
  }, [healthScoreData]);

  // Get current health score from instant query (more accurate than range query's last value)
  const currentHealthScore = React.useMemo(() => {
    const value = currentScoreData?.data?.result?.[0]?.value?.[1];
    if (value === undefined) return null;
    const score = parseFloat(value);
    return Number.isNaN(score) ? null : score;
  }, [currentScoreData]);

  // Calculate fixed 24-hour x-axis domain (now - 24h to now)
  const xDomain = React.useMemo((): [number, number] => {
    const now = Date.now();
    return [now - TWENTY_FOUR_HOURS, now];
  }, []);

  // Comprehensive loading and error state management
  const isAlertsLoading = !healthAlertsLoaded || !silencedAlertsLoaded;
  const isLoading =
    healthScoreLoading || currentScoreLoading || isAlertsLoading;

  const hasError =
    healthScoreError ||
    currentScoreError ||
    healthAlertsError ||
    silencedAlertsError;
  const hasNoData = chartData.length === 0;
  const showEmptyState = isLoading || hasError || hasNoData;

  // Determine specific error message
  const getErrorMessage = () => {
    if (healthScoreError || currentScoreError) {
      return t('Unable to retrieve health check data.');
    }
    if (healthAlertsError) {
      return t('Unable to retrieve alert data.');
    }
    if (silencedAlertsError) {
      return t('Unable to retrieve silenced alert data.');
    }
    return t(
      'Health check metrics are being collected. This may take a few moments.'
    );
  };

  const cardTitle = t('Infrastructure health');

  if (showEmptyState) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{cardTitle}</CardTitle>
        </CardHeader>
        <CardBody>
          <EmptyState
            headingLevel="h4"
            icon={SpaceShuttleIcon}
            titleText={t('Waiting for health checks')}
            variant={EmptyStateVariant.lg}
          >
            <EmptyStateBody>{getErrorMessage()}</EmptyStateBody>
          </EmptyState>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card className="odf-infrastructure-health-card">
      <CardHeader>
        <CardTitle>{cardTitle}</CardTitle>
      </CardHeader>
      <CardBody>
        <Grid hasGutter>
          {/* Health Score and Chart Row */}
          <GridItem md={3} sm={12}>
            <div className="odf-infrastructure-health-card__score">
              {currentHealthScore !== null ? (
                <>
                  <Title headingLevel="h2" size="3xl">
                    {Math.round(currentHealthScore)}%
                  </Title>
                  <Content component={ContentVariants.small}>
                    {t('Health Score')}
                  </Content>
                </>
              ) : (
                <Content component={ContentVariants.small}>
                  {t('No data')}
                </Content>
              )}
            </div>
          </GridItem>

          <GridItem md={9} sm={12} ref={chartRef}>
            {chartData.length > 0 ? (
              <div className="odf-infrastructure-health-card__chart">
                <Content component={ContentVariants.small}>
                  {t('Last 24 hours')}
                </Content>
                <Chart
                  ariaTitle={t('Health Score Over Time')}
                  containerComponent={
                    <ChartVoronoiContainer
                      labels={({ datum }) => datum.name}
                      constrainToVisibleArea
                    />
                  }
                  height={200}
                  width={chartWidth > 0 ? chartWidth - 40 : 600}
                  padding={{ top: 20, bottom: 40, left: 10, right: 10 }}
                  minDomain={{ x: xDomain[0], y: 0 }}
                  maxDomain={{ x: xDomain[1], y: 100 }}
                  scale={{ x: 'time', y: 'linear' }}
                  themeColor={ChartThemeColor.blue}
                >
                  <ChartAxis
                    tickFormat={(timestamp) => {
                      const date = new Date(timestamp);
                      return date.toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true,
                      });
                    }}
                    fixLabelOverlap
                    style={{
                      axis: { stroke: 'transparent' },
                      tickLabels: {
                        fontSize: 12,
                        fill: 'var(--pf-t--color--gray--50)',
                      },
                    }}
                  />
                  <ChartGroup>
                    <ChartArea
                      data={chartData}
                      // Inline styles are disabled, so the fill and stroke
                      // come from health-overview-card.scss.
                      disableInlineStyles
                      dataComponent={
                        <ClassNamedArea baseClassName="odf-infrastructure-health-card__chart-area" />
                      }
                      interpolation="monotoneX"
                    />
                  </ChartGroup>
                </Chart>
              </div>
            ) : (
              <Content
                component={ContentVariants.small}
                className="pf-v6-u-text-align-center"
              >
                {t('No chart data available')}
              </Content>
            )}
          </GridItem>

          {/* Active Issues Section */}
          <GridItem md={12}>
            <Title headingLevel="h3" size="md">
              {t('Unique active issues')}
            </Title>
          </GridItem>

          {[
            { count: criticalCount, label: 'Critical' },
            { count: moderateCount, label: 'Moderate' },
            { count: minorCount, label: 'Minor' },
          ].map(({ count, label }) => (
            <GridItem key={label} md={4} sm={4}>
              <Title headingLevel="h4" size="2xl">
                {count}
              </Title>
              <Content component={ContentVariants.small}>{t(label)}</Content>
            </GridItem>
          ))}

          {/* Action Link */}
          <GridItem md={12}>
            <Button
              variant={ButtonVariant.link}
              icon={<ArrowRightIcon />}
              iconPosition="end"
              className="pf-v6-u-font-size-lg"
              component="a"
              onClick={() => navigate('/odf/overview/health')}
            >
              {t('View health checks')}
            </Button>
          </GridItem>
        </Grid>
      </CardBody>
    </Card>
  );
};
