# Rules for our code

- Personal data: A log line has ids only, and never a name, an email or an address.
- Money: An amount is always in whole cents and is never divided.
- Timeouts: A fetch has a signal, for example AbortSignal.timeout(5000).
- Errors: A catch logs the error with logger.error or throws it again.
