# Overview chart verification

Each chart offers Show values. The values come from the same series passed to the chart. The Overview waits for the selected run's records before displaying charts. The workspace uses the matching snapshot, plus the saved inventory and architecture when the run has stored report context. Older runs without stored context use the snapshot-level inventory.

The archive breakdown includes excluded files. Meaningful file share is based on the inventory and does not measure depth of analysis. Category groups retain every recorded category. The provider-duration API filters by run before limiting results, labels failed attempts in the chart, and does not infer duration for unlogged local inference. Report availability summarizes saved report records. Downloads still verify the actual file hashes.

The browser test compared all eleven chart series with the API on an isolated fixture. Test telemetry was inserted into the isolated database to validate recorded durations without contacting a provider. Sixty newer records for a different run did not displace the selected run's duration. The test used five meaningful files and one excluded file to detect a false 100% result.

The current testig2 run reported 20 meaningful files, zero excluded, 15 backend files, two configuration files, one documentation file and two shared files. The current server's API also recorded two findings, 25 capability assessments and three ready report records. The validated source package does not restart the existing app process.
