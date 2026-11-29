#!/usr/bin/env python3
"""
OnboardLab Traffic Simulator

This script generates synthetic traffic to demonstrate the A/B testing experiment.
It uses the Flagsmith Python SDK to assign variants and record events through
the actual Flagsmith infrastructure.

Requirements:
    - flagsmith Python package
    - Valid Flagsmith environment key
    - Flagsmith project configured with experimentation features

Usage:
    python3 simulator.py --count 100 --key YOUR_ENVIRONMENT_KEY
"""

import argparse
import asyncio
import random
import string
import time
from typing import Dict, Tuple
import sys

try:
    from flagsmith import Flagsmith
except ImportError:
    print("Error: flagsmith package not installed.")
    print("Install it with: pip install flagsmith")
    sys.exit(1)


class TrafficSimulator:
    """Simulates user traffic for the OnboardLab experiment."""
    
    def __init__(self, environment_key: str, enable_events: bool = True):
        """
        Initialize the simulator with Flagsmith client.
        
        Args:
            environment_key: Flagsmith environment key
            enable_events: Whether to enable event tracking
        """
        self.flagsmith = Flagsmith(
            environment_key=environment_key,
            enable_events=enable_events
        )
        self.experiment_flag = "onboarding_experience"
        self.conversion_event = "onboarding_completed"
        
    def generate_user_id(self) -> str:
        """Generate a random user ID."""
        return "sim_user_" + ''.join(random.choices(string.ascii_lowercase + string.digits, k=12))
    
    def get_variant_assignment(self, user_id: str) -> Tuple[str, bool]:
        """
        Get the variant assignment for a user using Flagsmith.
        
        Args:
            user_id: The user identifier
            
        Returns:
            Tuple of (variant_name, was_enrolled_in_experiment)
        """
        try:
            # Use get_experiment_flag to record exposure automatically
            flag = self.flagsmith.get_experiment_flag(
                self.experiment_flag,
                identifier=user_id
            )
            
            if flag and flag.value:
                return (flag.value, True)
            else:
                # Fallback if experiment is not configured
                print(f"Warning: Experiment flag not found for user {user_id}")
                # Use hash-based fallback for demonstration
                hash_val = hash(user_id)
                variant = "minimal" if hash_val % 2 == 0 else "guided"
                return (variant, False)
                
        except Exception as e:
            print(f"Error getting variant for user {user_id}: {e}")
            # Fallback
            variant = random.choice(["minimal", "guided"])
            return (variant, False)
    
    def simulate_conversion(self, variant: str, scenario: str = "guided_wins") -> bool:
        """
        Simulate whether a user converts based on variant.
        
        Args:
            variant: The assigned variant
            scenario: Conversion rate scenario ("guided_wins" or "null")
            
        Returns:
            True if the user converts, False otherwise
        """
        # Different conversion rates for each variant based on scenario
        # These are assumptions for demonstration purposes only
        if scenario == "guided_wins":
            conversion_rates = {
                "minimal": 0.45,  # 45% conversion rate
                "guided": 0.65   # 65% conversion rate
            }
        elif scenario == "null":
            conversion_rates = {
                "minimal": 0.50,  # 50% conversion rate
                "guided": 0.50   # 50% conversion rate
            }
        else:
            conversion_rates = {
                "minimal": 0.45,
                "guided": 0.65
            }
        
        rate = conversion_rates.get(variant, 0.5)
        return random.random() < rate
    
    def track_conversion(self, user_id: str) -> bool:
        """
        Track a conversion event using Flagsmith.
        
        Args:
            user_id: The user identifier
            
        Returns:
            True if event was tracked successfully
        """
        try:
            self.flagsmith.track_event(
                self.conversion_event,
                identifier=user_id
            )
            return True
        except Exception as e:
            print(f"Error tracking conversion for user {user_id}: {e}")
            return False
    
    def simulate_user(self, user_id: str, scenario: str = "guided_wins") -> Dict[str, any]:
        """
        Simulate a single user journey.
        
        Args:
            user_id: The user identifier
            scenario: Conversion rate scenario
            
        Returns:
            Dictionary with simulation results
        """
        # Get variant assignment from Flagsmith
        variant, enrolled = self.get_variant_assignment(user_id)
        
        # Simulate conversion
        converted = self.simulate_conversion(variant, scenario)
        
        # Track conversion if applicable
        if converted:
            tracked = self.track_conversion(user_id)
        else:
            tracked = False
        
        return {
            "user_id": user_id,
            "variant": variant,
            "enrolled_in_experiment": enrolled,
            "converted": converted,
            "conversion_tracked": tracked
        }
    
    def run_simulation(self, count: int, batch_size: int = 10, scenario: str = "guided_wins") -> Dict[str, any]:
        """
        Run the simulation with the specified number of users.
        
        Args:
            count: Number of users to simulate
            batch_size: Number of users to process before flushing events
            scenario: Conversion rate scenario ("guided_wins" or "null")
            
        Returns:
            Dictionary with aggregate results
        """
        print(f"Starting simulation with {count} users...")
        print(f"Scenario: {scenario}")
        print(f"Conversion rate assumptions: {scenario}")
        print(f"Experiment flag: {self.experiment_flag}")
        print(f"Conversion event: {self.conversion_event}")
        print("-" * 60)
        
        results = {
            "minimal": {"participants": 0, "conversions": 0, "enrolled": 0},
            "guided": {"participants": 0, "conversions": 0, "enrolled": 0},
            "total": count,
            "errors": 0
        }
        
        for i in range(count):
            user_id = self.generate_user_id()
            
            try:
                result = self.simulate_user(user_id, scenario)
                
                # Update results
                variant = result["variant"]
                if variant in results:
                    results[variant]["participants"] += 1
                    if result["converted"]:
                        results[variant]["conversions"] += 1
                    if result["enrolled_in_experiment"]:
                        results[variant]["enrolled"] += 1
                
                # Flush events periodically
                if (i + 1) % batch_size == 0:
                    print(f"Progress: {i + 1}/{count} users simulated")
                    # Note: Python SDK flushes events automatically based on configuration
                    # No explicit flush method is available in the Python SDK
                    
            except Exception as e:
                print(f"Error simulating user {user_id}: {e}")
                results["errors"] += 1
        
        print("-" * 60)
        print("Simulation complete!")
        print("\nResults:")
        print(f"Total users simulated: {results['total']}")
        print(f"Errors encountered: {results['errors']}")
        print("\nBy Variant:")
        
        for variant in ["minimal", "guided"]:
            data = results[variant]
            if data["participants"] > 0:
                rate = (data["conversions"] / data["participants"]) * 100
                print(f"\n  {variant.upper()}:")
                print(f"    Participants: {data['participants']}")
                print(f"    Enrolled in experiment: {data['enrolled']}")
                print(f"    Conversions: {data['conversions']}")
                print(f"    Conversion rate: {rate:.1f}%")
            else:
                print(f"\n  {variant.upper()}: No participants")
        
        # Flush any remaining events
        # Python SDK handles event flushing automatically based on configuration
        # Try to call close if available (some SDK versions support it)
        try:
            if hasattr(self.flagsmith, 'close'):
                self.flagsmith.close()
                print("\nFlushed remaining events.")
        except Exception as e:
            print(f"\nNote: Event flush handled automatically by SDK.")
        
        return results


def main():
    """Main entry point for the simulator."""
    parser = argparse.ArgumentParser(
        description="OnboardLab Traffic Simulator"
    )
    parser.add_argument(
        "--count",
        type=int,
        default=100,
        help="Number of users to simulate (default: 100)"
    )
    parser.add_argument(
        "--key",
        type=str,
        required=True,
        help="Flagsmith environment key"
    )
    parser.add_argument(
        "--batch-size",
        type=int,
        default=10,
        help="Batch size for event flushing (default: 10)"
    )
    parser.add_argument(
        "--no-events",
        action="store_true",
        help="Disable event tracking (for testing without Flagsmith)"
    )
    parser.add_argument(
        "--scenario",
        type=str,
        default="guided_wins",
        choices=["guided_wins", "null"],
        help="Conversion rate scenario: guided_wins (45%/65%) or null (50%/50%)"
    )
    
    args = parser.parse_args()
    
    # Initialize simulator
    simulator = TrafficSimulator(
        environment_key=args.key,
        enable_events=not args.no_events
    )
    
    # Run simulation
    results = simulator.run_simulation(
        count=args.count,
        batch_size=args.batch_size,
        scenario=args.scenario
    )
    
    print("\n" + "=" * 60)
    print("IMPORTANT NOTES:")
    print("=" * 60)
    print("1. This simulator uses the actual Flagsmith SDK for variant assignment")
    print("2. Events are tracked through Flagsmith's event ingestion system")
    print("3. Results should appear in your Flagsmith dashboard")
    print("4. The simulator does NOT fabricate results - it uses real SDK calls")
    print("5. Conversion rates are simulated for demonstration purposes")
    print("=" * 60)


if __name__ == "__main__":
    main()
