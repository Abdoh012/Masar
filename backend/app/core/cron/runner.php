<?php

require_once __DIR__ . '/../database/connection.php';

require_once __DIR__ . '/../../../cron/cleanup_temp_files.php';
require_once __DIR__ . '/../../../cron/close_expired_trainings.php';
require_once __DIR__ . '/../../../cron/expire_trial_periods.php';
require_once __DIR__ . '/../../../cron/send_expiry_notifications.php';
require_once __DIR__ . '/../../../cron/cleanup_expired_tokens.php';
require_once __DIR__ . '/../../../cron/cleanup_audit_logs.php';

/*
|--------------------------------------------------------------------------
| Central Job Registry
|--------------------------------------------------------------------------
|
| Single source of truth for the jobs the Cron Core knows about: both
| cron_list_jobs() and cron_run_job() read from this registry, so job
| registration and job execution can never drift apart.
|
| Each entry maps a job name to a callable that runs the job and returns
| a result array; cron_run_job() adds the canonical `success` and `job`
| keys to it.
|
*/

function cron_job_registry(): array
{
    return [
        'cleanup_temp_files' => static function (PDO $pdo): array {
            $deletedCount = cleanup_temp_files(
                __DIR__ . '/../../../storage/uploads/temp',
                24
            );

            return [
                'message' => 'Temporary files cleaned successfully.',
                'deleted_count' => $deletedCount,
            ];
        },

        'close_expired_trainings' => static function (PDO $pdo): array {
            $closedCount = close_expired_trainings($pdo);

            return [
                'message' => 'Expired trainings closed successfully.',
                'closed_count' => $closedCount,
            ];
        },

        'expire_trial_periods' => static function (PDO $pdo): array {
            $expiredCount = expire_trial_periods($pdo);

            return [
                'message' => 'Trial periods expired successfully.',
                'expired_count' => $expiredCount,
            ];
        },

        'send_expiry_notifications' => static function (PDO $pdo): array {
            $sentCount = send_expiry_notifications($pdo);

            return [
                'message' => 'Expiry notifications sent successfully.',
                'sent_count' => $sentCount,
            ];
        },

        'cleanup_expired_tokens' => static function (PDO $pdo): array {
            $deletedCount = cleanup_expired_tokens();

            return [
                'message' => 'Expired tokens cleaned successfully.',
                'deleted_count' => $deletedCount,
            ];
        },

        'cleanup_audit_logs' => static function (PDO $pdo): array {
            $deletedCount = cleanup_audit_logs();

            return [
                'message' => 'Audit logs cleaned successfully.',
                'deleted_count' => $deletedCount,
            ];
        },
    ];
}

function cron_list_jobs(): array
{
    return array_keys(
        cron_job_registry()
    );
}

function cron_run_job(string $jobName): array
{
    $jobName = strtolower(trim($jobName));

    /*
     * The connection is established before dispatch, as before, so a
     * broken database fails every job through the same error path.
     */
    $pdo = get_database_connection();

    try {
        $handlers = cron_job_registry();

        if (!array_key_exists($jobName, $handlers)) {
            return [
                'success' => false,
                'job' => $jobName,
                'message' => 'Unknown cron job.',
            ];
        }

        $result = $handlers[$jobName]($pdo);

        return array_merge(
            [
                'success' => true,
                'job' => $jobName,
            ],
            $result
        );
    } catch (Throwable $exception) {
        return [
            'success' => false,
            'job' => $jobName,
            'message' => $exception->getMessage(),
        ];
    }
}

function cron_run_all_jobs(): array
{
    $results = [];

    foreach (cron_list_jobs() as $jobName) {
        $results[] = cron_run_job($jobName);
    }

    return $results;
}
