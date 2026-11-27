<?php

namespace App\Services;

use RuntimeException;

/** An error whose message is safe to show to the person using the app. */
class GroqException extends RuntimeException
{
}
